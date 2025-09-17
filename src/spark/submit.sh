#!/bin/bash

SPARK_HOME=${SPARK_HOME:-/opt/spark}
KAFKA_VERSION="3.4.0"
SCALA_VERSION="2.12"
ELASTICSEARCH_VERSION="8.9.0"

# Spark packages for Kafka and Elasticsearch integration
PACKAGES="org.apache.spark:spark-sql-kafka-0-10_${SCALA_VERSION}:${KAFKA_VERSION},org.elasticsearch:elasticsearch-spark-30_${SCALA_VERSION}:${ELASTICSEARCH_VERSION}"

echo "Submitting Spark Streaming Job..."
echo "Packages: $PACKAGES"

$SPARK_HOME/bin/spark-submit \
    --class UserBehaviorProcessor \
    --packages $PACKAGES \
    --conf spark.sql.adaptive.enabled=true \
    --conf spark.sql.adaptive.coalescePartitions.enabled=true \
    --conf spark.sql.streaming.checkpointLocation=./checkpoint \
    --conf spark.sql.streaming.forceDeleteTempCheckpointLocation=true \
    --driver-memory 2g \
    --executor-memory 2g \
    --executor-cores 2 \
    --total-executor-cores 4 \
    streaming_processor.py

echo "Spark job submitted!"