#!/bin/bash

# Cloudflare Tunnel Setup Script
# Run this script on your mini PC to set up the tunnel

set -e

echo "🌐 Setting up Cloudflare Tunnel for Analytics Dashboard..."

# Check if cloudflared is installed
if ! command -v cloudflared &> /dev/null; then
    echo "📦 Installing cloudflared..."

    # For Ubuntu/Debian
    if command -v apt &> /dev/null; then
        curl -L --output cloudflared.deb https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb
        sudo dpkg -i cloudflared.deb
        rm cloudflared.deb

    # For CentOS/RHEL/Fedora
    elif command -v yum &> /dev/null; then
        curl -L --output cloudflared.rpm https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-x86_64.rpm
        sudo rpm -i cloudflared.rpm
        rm cloudflared.rpm

    # For other systems, download binary directly
    else
        echo "⚠️  Please install cloudflared manually from: https://github.com/cloudflare/cloudflared/releases"
        exit 1
    fi
fi

echo "✅ cloudflared installed"

# Check if user is logged in to Cloudflare
if [ ! -f ~/.cloudflared/cert.pem ]; then
    echo "🔐 Please authenticate with Cloudflare first:"
    echo "Run: cloudflared tunnel login"
    echo "This will open a browser window for authentication."
    exit 1
fi

# Read configuration
echo "📋 Please provide the following information:"

read -p "Enter your domain (e.g., yourdomain.com): " DOMAIN
read -p "Enter tunnel name (default: analytics-tunnel): " TUNNEL_NAME
TUNNEL_NAME=${TUNNEL_NAME:-analytics-tunnel}

# Create tunnel if it doesn't exist
if ! cloudflared tunnel list | grep -q "$TUNNEL_NAME"; then
    echo "🔧 Creating tunnel: $TUNNEL_NAME"
    cloudflared tunnel create "$TUNNEL_NAME"
else
    echo "✅ Tunnel $TUNNEL_NAME already exists"
fi

# Get tunnel ID
TUNNEL_ID=$(cloudflared tunnel list | grep "$TUNNEL_NAME" | awk '{print $1}')
echo "🆔 Tunnel ID: $TUNNEL_ID"

# Create DNS records
echo "🌍 Creating DNS records..."

# Dashboard
cloudflared tunnel route dns "$TUNNEL_NAME" "analytics.$DOMAIN" || echo "⚠️  DNS record for analytics.$DOMAIN may already exist"

# API
cloudflared tunnel route dns "$TUNNEL_NAME" "api-analytics.$DOMAIN" || echo "⚠️  DNS record for api-analytics.$DOMAIN may already exist"

# CDN
cloudflared tunnel route dns "$TUNNEL_NAME" "cdn-analytics.$DOMAIN" || echo "⚠️  DNS record for cdn-analytics.$DOMAIN may already exist"

# Create configuration file
echo "📝 Creating tunnel configuration..."

cat > /tmp/tunnel-config.yml << EOF
tunnel: $TUNNEL_ID
credentials-file: ~/.cloudflared/$TUNNEL_ID.json

ingress:
  # Analytics Dashboard
  - hostname: analytics.$DOMAIN
    service: http://localhost:3001
    originRequest:
      httpHostHeader: analytics.$DOMAIN
      originServerName: analytics.$DOMAIN

  # Analytics API
  - hostname: api-analytics.$DOMAIN
    service: http://localhost:3000
    originRequest:
      httpHostHeader: api-analytics.$DOMAIN
      originServerName: api-analytics.$DOMAIN

  # SDK Distribution
  - hostname: cdn-analytics.$DOMAIN
    service: http://localhost:3000
    path: /dist/*
    originRequest:
      httpHostHeader: cdn-analytics.$DOMAIN
      originServerName: cdn-analytics.$DOMAIN

  # Catch-all rule (required)
  - service: http_status:404
EOF

# Move config to proper location
sudo mkdir -p /etc/cloudflared
sudo cp /tmp/tunnel-config.yml /etc/cloudflared/config.yml
sudo chown cloudflared:cloudflared /etc/cloudflared/config.yml

# Create systemd service
echo "🔧 Setting up systemd service..."

sudo tee /etc/systemd/system/cloudflared.service > /dev/null << EOF
[Unit]
Description=Cloudflare Tunnel
After=network.target

[Service]
Type=simple
User=cloudflared
ExecStart=/usr/local/bin/cloudflared tunnel --config /etc/cloudflared/config.yml run
Restart=on-failure
RestartSec=5s

[Install]
WantedBy=multi-user.target
EOF

# Create cloudflared user if it doesn't exist
if ! id cloudflared &>/dev/null; then
    sudo useradd -r -s /bin/false cloudflared
fi

# Set up credentials
sudo mkdir -p /etc/cloudflared
sudo cp ~/.cloudflared/$TUNNEL_ID.json /etc/cloudflared/
sudo chown -R cloudflared:cloudflared /etc/cloudflared

# Enable and start service
sudo systemctl daemon-reload
sudo systemctl enable cloudflared
sudo systemctl start cloudflared

echo "✅ Cloudflare Tunnel setup complete!"
echo ""
echo "📋 Your analytics dashboard will be available at:"
echo "   🌐 Dashboard: https://analytics.$DOMAIN"
echo "   🔌 API: https://api-analytics.$DOMAIN"
echo "   📦 SDK: https://cdn-analytics.$DOMAIN/analytics-sdk.min.js"
echo ""
echo "🔧 Service management commands:"
echo "   Start:   sudo systemctl start cloudflared"
echo "   Stop:    sudo systemctl stop cloudflared"
echo "   Status:  sudo systemctl status cloudflared"
echo "   Logs:    sudo journalctl -u cloudflared -f"
echo ""
echo "⚠️  Make sure your analytics services are running on ports 3000 (API) and 3001 (Dashboard)"