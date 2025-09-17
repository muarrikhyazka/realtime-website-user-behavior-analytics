from pyspark.sql import SparkSession
from pyspark.sql.functions import *
from pyspark.sql.types import *
import json
import os
from datetime import datetime, timedelta

class UserBehaviorProcessor:
    def __init__(self):
        self.spark = SparkSession.builder \
            .appName("UserBehaviorAnalytics") \
            .config("spark.sql.adaptive.enabled", "true") \
            .config("spark.sql.adaptive.coalescePartitions.enabled", "true") \
            .getOrCreate()

        self.spark.sparkContext.setLogLevel("WARN")

        self.kafka_brokers = os.getenv('KAFKA_BROKERS', 'localhost:9092')
        self.kafka_topic_events = os.getenv('KAFKA_TOPIC_EVENTS', 'user-events')
        self.kafka_topic_processed = os.getenv('KAFKA_TOPIC_PROCESSED', 'processed-events')
        self.elasticsearch_host = os.getenv('ELASTICSEARCH_HOST', 'localhost:9200')
        self.checkpoint_location = "./checkpoint"

        self.event_schema = StructType([
            StructField("event_id", StringType(), True),
            StructField("event_name", StringType(), True),
            StructField("site_id", StringType(), True),
            StructField("user_id", StringType(), True),
            StructField("session_id", StringType(), True),
            StructField("timestamp", LongType(), True),
            StructField("url", StringType(), True),
            StructField("user_agent", StringType(), True),
            StructField("screen_resolution", StringType(), True),
            StructField("viewport_size", StringType(), True),
            StructField("timezone", StringType(), True),
            StructField("language", StringType(), True),
            StructField("ip_address", StringType(), True),
            StructField("country", StringType(), True),
            StructField("city", StringType(), True),
            StructField("device_type", StringType(), True),
            StructField("browser", StringType(), True),
            StructField("os", StringType(), True),
            StructField("properties", MapType(StringType(), StringType()), True)
        ])

    def read_kafka_stream(self):
        """Read streaming data from Kafka"""
        df = self.spark \
            .readStream \
            .format("kafka") \
            .option("kafka.bootstrap.servers", self.kafka_brokers) \
            .option("subscribe", self.kafka_topic_events) \
            .option("startingOffsets", "latest") \
            .option("failOnDataLoss", "false") \
            .load()

        # Parse JSON data
        events_df = df.select(
            col("key").cast("string").alias("kafka_key"),
            from_json(col("value").cast("string"), self.event_schema).alias("event"),
            col("timestamp").alias("kafka_timestamp"),
            col("partition"),
            col("offset")
        ).select("event.*", "kafka_timestamp", "partition", "offset")

        return events_df

    def enrich_events(self, events_df):
        """Enrich events with additional computed fields"""
        enriched_df = events_df \
            .withColumn("event_date", to_date(from_unixtime(col("timestamp") / 1000))) \
            .withColumn("event_hour", hour(from_unixtime(col("timestamp") / 1000))) \
            .withColumn("is_mobile",
                       when(col("device_type").isin(["mobile", "tablet"]), True).otherwise(False)) \
            .withColumn("page_path",
                       regexp_extract(col("url"), r"https?://[^/]+(.*)", 1)) \
            .withColumn("domain",
                       regexp_extract(col("url"), r"https?://([^/]+)", 1)) \
            .withColumn("is_bounce",
                       when(col("event_name") == "page_view", True).otherwise(False))

        return enriched_df

    def sessionize_events(self, events_df):
        """Create user sessions from events"""
        from pyspark.sql.window import Window

        # Window specification for session analysis
        user_window = Window.partitionBy("user_id", "site_id").orderBy("timestamp")

        # Calculate time differences between events
        events_with_gaps = events_df \
            .withColumn("prev_timestamp", lag("timestamp").over(user_window)) \
            .withColumn("time_gap",
                       when(col("prev_timestamp").isNull(), 0)
                       .otherwise((col("timestamp") - col("prev_timestamp")) / 1000 / 60)) \
            .withColumn("session_break",
                       when(col("time_gap") > 30, 1).otherwise(0))  # 30 minute session timeout

        # Create session boundaries
        sessions_df = events_with_gaps \
            .withColumn("session_number",
                       sum("session_break").over(user_window.rowsBetween(Window.unboundedPreceding, 0))) \
            .withColumn("computed_session_id",
                       concat(col("user_id"), lit("_"), col("session_number")))

        return sessions_df

    def calculate_aggregates(self, events_df):
        """Calculate real-time aggregates"""
        # 5-minute window aggregates
        windowed_aggregates = events_df \
            .withWatermark("kafka_timestamp", "1 minute") \
            .groupBy(
                window(col("kafka_timestamp"), "5 minutes"),
                col("site_id"),
                col("event_name")
            ) \
            .agg(
                countDistinct("user_id").alias("unique_users"),
                count("*").alias("event_count"),
                collect_set("country").alias("countries"),
                collect_set("device_type").alias("device_types"),
                avg(col("properties.session_duration").cast("double")).alias("avg_session_duration")
            ) \
            .withColumn("window_start", col("window.start")) \
            .withColumn("window_end", col("window.end")) \
            .drop("window")

        return windowed_aggregates

    def detect_anomalies(self, aggregates_df):
        """Simple anomaly detection based on thresholds"""
        anomalies_df = aggregates_df \
            .withColumn("is_anomaly",
                       when(col("unique_users") > 1000, True)  # Example threshold
                       .when(col("event_count") > 10000, True)
                       .otherwise(False)) \
            .filter(col("is_anomaly") == True)

        return anomalies_df

    def write_to_kafka(self, df, topic):
        """Write processed data back to Kafka"""
        query = df \
            .select(
                col("site_id").alias("key"),
                to_json(struct("*")).alias("value")
            ) \
            .writeStream \
            .format("kafka") \
            .option("kafka.bootstrap.servers", self.kafka_brokers) \
            .option("topic", topic) \
            .option("checkpointLocation", f"{self.checkpoint_location}/kafka_{topic}") \
            .outputMode("append") \
            .start()

        return query

    def write_to_elasticsearch(self, df, index_name):
        """Write data to Elasticsearch"""
        def write_to_es(batch_df, batch_id):
            if batch_df.count() > 0:
                batch_df.write \
                    .format("org.elasticsearch.spark.sql") \
                    .option("es.resource", f"{index_name}") \
                    .option("es.nodes", self.elasticsearch_host) \
                    .option("es.port", "9200") \
                    .option("es.nodes.wan.only", "true") \
                    .option("es.mapping.id", "event_id") \
                    .mode("append") \
                    .save()

        query = df.writeStream \
            .foreachBatch(write_to_es) \
            .option("checkpointLocation", f"{self.checkpoint_location}/es_{index_name}") \
            .outputMode("append") \
            .start()

        return query

    def write_to_console(self, df, name="debug"):
        """Write data to console for debugging"""
        query = df.writeStream \
            .format("console") \
            .option("truncate", False) \
            .option("numRows", 10) \
            .outputMode("append") \
            .trigger(processingTime="30 seconds") \
            .start()

        return query

    def start_processing(self):
        """Main processing pipeline"""
        print("Starting User Behavior Analytics Processing...")

        # Read from Kafka
        events_stream = self.read_kafka_stream()

        # Enrich events
        enriched_events = self.enrich_events(events_stream)

        # Sessionize
        sessionized_events = self.sessionize_events(enriched_events)

        # Calculate aggregates
        aggregates = self.calculate_aggregates(enriched_events)

        # Detect anomalies
        anomalies = self.detect_anomalies(aggregates)

        # Start multiple streams
        queries = []

        # Write enriched events to Elasticsearch
        es_query = self.write_to_elasticsearch(
            enriched_events,
            "processed-user-events"
        )
        queries.append(es_query)

        # Write aggregates to Kafka for downstream processing
        kafka_query = self.write_to_kafka(
            aggregates,
            self.kafka_topic_processed
        )
        queries.append(kafka_query)

        # Console output for monitoring (optional, enable for debugging)
        # console_query = self.write_to_console(enriched_events, "enriched_events")
        # queries.append(console_query)

        # Monitor anomalies
        anomaly_query = self.write_to_console(anomalies, "anomalies")
        queries.append(anomaly_query)

        print(f"Started {len(queries)} streaming queries")

        try:
            # Wait for all queries to terminate
            for query in queries:
                query.awaitTermination()
        except KeyboardInterrupt:
            print("Stopping all queries...")
            for query in queries:
                query.stop()
        finally:
            self.spark.stop()

def main():
    processor = UserBehaviorProcessor()
    processor.start_processing()

if __name__ == "__main__":
    main()