#!/bin/bash

# Cloud Run Deployment Script for AI Jocko
# Usage: ./deploy.sh [command]

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
PROJECT_ID=${GCP_PROJECT_ID:-""}
REGION=${GCP_REGION:-"us-central1"}
SERVICE_NAME="ai-jocko"
IMAGE_NAME="gcr.io/${PROJECT_ID}/${SERVICE_NAME}"

# Functions
print_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

check_prerequisites() {
    print_info "Checking prerequisites..."
    
    if ! command -v gcloud &> /dev/null; then
        print_error "gcloud CLI not found. Please install it from https://cloud.google.com/sdk/docs/install"
        exit 1
    fi
    
    if ! command -v docker &> /dev/null; then
        print_error "Docker not found. Please install it from https://www.docker.com/get-started"
        exit 1
    fi
    
    if [ -z "$PROJECT_ID" ]; then
        print_error "GCP_PROJECT_ID environment variable not set"
        echo "Please set it with: export GCP_PROJECT_ID=your-project-id"
        exit 1
    fi
    
    print_info "All prerequisites met!"
}

setup_gcloud() {
    print_info "Setting up Google Cloud..."
    gcloud config set project "$PROJECT_ID"
    
    print_info "Enabling required APIs..."
    gcloud services enable cloudbuild.googleapis.com
    gcloud services enable run.googleapis.com
    gcloud services enable containerregistry.googleapis.com
    
    print_info "Google Cloud setup complete!"
}

build_local() {
    print_info "Building Docker image locally..."
    docker build -t "${IMAGE_NAME}:latest" .
    print_info "Build complete!"
}

test_local() {
    print_info "Testing Docker image locally..."
    print_warning "Make sure you have set required environment variables"
    
    docker run -p 3000:3000 \
        -e AUTH_SECRET="${AUTH_SECRET:-test-secret}" \
        -e DATABASE_URL="${DATABASE_URL:-}" \
        -e NODE_ENV=production \
        "${IMAGE_NAME}:latest"
}

deploy_cloudbuild() {
    print_info "Deploying using Cloud Build..."
    check_prerequisites
    gcloud builds submit --config cloudbuild.yaml
    print_info "Deployment complete!"
}

deploy_manual() {
    print_info "Deploying manually..."
    check_prerequisites
    
    print_info "Building and pushing image..."
    docker build -t "${IMAGE_NAME}:latest" .
    docker push "${IMAGE_NAME}:latest"
    
    print_info "Deploying to Cloud Run..."
    gcloud run deploy "$SERVICE_NAME" \
        --image "${IMAGE_NAME}:latest" \
        --region "$REGION" \
        --platform managed \
        --allow-unauthenticated \
        --memory 2Gi \
        --cpu 2 \
        --timeout 300 \
        --max-instances 10 \
        --min-instances 0 \
        --port 3000
    
    print_info "Deployment complete!"
}

set_env_vars() {
    print_info "Setting environment variables..."
    
    if [ -z "$AUTH_SECRET" ] || [ -z "$DATABASE_URL" ]; then
        print_error "Required environment variables not set"
        echo "Please set: AUTH_SECRET, DATABASE_URL"
        exit 1
    fi
    
    gcloud run services update "$SERVICE_NAME" \
        --region "$REGION" \
        --set-env-vars "AUTH_SECRET=${AUTH_SECRET},DATABASE_URL=${DATABASE_URL},NODE_ENV=production"
    
    print_info "Environment variables updated!"
}

view_logs() {
    print_info "Fetching logs..."
    gcloud run services logs read "$SERVICE_NAME" --region "$REGION" --limit 50
}

get_url() {
    print_info "Getting service URL..."
    gcloud run services describe "$SERVICE_NAME" --region "$REGION" --format 'value(status.url)'
}

show_help() {
    cat << EOF
AI Jocko Cloud Run Deployment Script

Usage: ./deploy.sh [command]

Commands:
    setup           - Setup Google Cloud project and enable APIs
    build           - Build Docker image locally
    test            - Test Docker image locally
    deploy          - Deploy using Cloud Build (recommended)
    deploy-manual   - Deploy manually (build + push + deploy)
    set-env         - Set environment variables
    logs            - View service logs
    url             - Get service URL
    help            - Show this help message

Environment Variables:
    GCP_PROJECT_ID  - Google Cloud Project ID (required)
    GCP_REGION      - Google Cloud Region (default: us-central1)
    AUTH_SECRET     - Authentication secret (required for deployment)
    DATABASE_URL    - Database connection string (required for deployment)

Examples:
    export GCP_PROJECT_ID=my-project
    export AUTH_SECRET=\$(openssl rand -base64 32)
    export DATABASE_URL=postgresql://user:pass@host/db
    
    ./deploy.sh setup
    ./deploy.sh deploy
    ./deploy.sh logs

EOF
}

# Main script
case "${1:-help}" in
    setup)
        setup_gcloud
        ;;
    build)
        build_local
        ;;
    test)
        test_local
        ;;
    deploy)
        deploy_cloudbuild
        ;;
    deploy-manual)
        deploy_manual
        ;;
    set-env)
        set_env_vars
        ;;
    logs)
        view_logs
        ;;
    url)
        get_url
        ;;
    help|*)
        show_help
        ;;
esac
