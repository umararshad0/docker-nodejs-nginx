# Dockerized Node.js Application Behind Nginx

A containerized Node.js and Express application deployed behind an Nginx reverse proxy using Docker Compose. The stack demonstrates container networking, service discovery, health checks, local TLS, and reverse-proxy troubleshooting.

## Problem Statement

Running an application server and reverse proxy in separate containers introduces operational challenges. Incorrect port mappings, unavailable upstream services, container startup order, and service discovery issues can prevent requests from reaching the application.

## Solution

This project implements a multi-container architecture in which Nginx handles incoming browser traffic and forwards requests to a private Node.js service over a dedicated Docker network.

Docker Compose manages the services and their dependencies, while a Node.js health endpoint allows Docker to check application availability before Nginx starts.

The implementation also includes local HTTPS, container health monitoring, and a documented troubleshooting workflow for diagnosing upstream failures.

## Architecture

![Docker Node.js Nginx Architecture](docs/screenshots/docker-nodejs-nginx-architecture.drawio.png)

### Request Flow

```text
                    Browser
                       |
             http://localhost:8080
                       |
                       v
              +------------------+
              |      Nginx       |
              |  Reverse Proxy   |
              |    Port 80       |
              +--------+---------+
                       |
                HTTP redirect
                       |
             https://localhost:8443
                       |
                       v
              +------------------+
              |      Nginx       |
              |   TLS / HTTPS    |
              |    Port 443      |
              +--------+---------+
                       |
                Docker network
                  node-app:3000
                       |
                       v
              +------------------+
              |     Node.js      |
              |     Express      |
              |    Port 3000     |
              +------------------+
```

### Request Processing

1. The browser sends a request to `localhost:8080`.
2. Docker maps host port `8080` to Nginx port `80`.
3. Nginx redirects HTTP traffic to HTTPS.
4. The browser connects through host port `8443`, mapped to Nginx port `443`.
5. Nginx forwards the request to `node-app:3000` over the Docker network.
6. Docker's internal DNS resolves `node-app` to the Node.js container.
7. Express processes the request.
8. Nginx returns the application response to the browser.

## Technology Stack

- **Containerization:** Docker
- **Orchestration:** Docker Compose
- **Application Runtime:** Node.js
- **Web Framework:** Express
- **Reverse Proxy:** Nginx
- **Networking:** Docker bridge network
- **Availability Checks:** Docker health checks
- **Transport Security:** Local TLS with OpenSSL

## Project Structure

```text
docker-nodejs-nginx/
├── app/
│   ├── app.js
│   └── package.json
├── nginx/
│   └── nginx.conf
├── Dockerfile
├── docker-compose.yml
├── .dockerignore
├── .gitignore
├── docs/
│   └── screenshots/
└── README.md
```

## Implementation

### 1. Docker Image

The `Dockerfile` builds the Node.js application image using an official Alpine-based Node.js image.

The application runtime and dependencies are installed inside the container, avoiding the need to install Node.js directly on the host machine.

### 2. Docker Compose Services

Docker Compose manages two application services:

| Service | Responsibility |
|---|---|
| `nginx` | Receives browser traffic, handles TLS, and proxies requests |
| `node-app` | Runs the Express application on port `3000` |

Both services communicate through a dedicated Docker bridge network:

```text
app-network
```

Nginx uses the Compose service name to reach the application:

```text
node-app:3000
```

This uses Docker's internal DNS rather than manually assigned container IP addresses.

### 3. Port Mapping

Only Nginx publishes ports to the host.

| Host Port | Container Port | Purpose |
|---|---|---|
| `8080` | `80` | HTTP redirect |
| `8443` | `443` | HTTPS application access |
| Not published | `3000` | Internal Node.js application |

The Node.js service remains accessible through the Docker network rather than directly through a host-published port.

### 4. Health Checks and Service Dependencies

The Node.js application exposes a health endpoint:

```text
GET /health
```

Expected response:

```json
{
  "status": "ok"
}
```

Docker uses this endpoint to determine whether the Node.js service is healthy.

Nginx is configured with a health-based dependency:

```yaml
depends_on:
  node-app:
    condition: service_healthy
```

This makes Docker Compose wait for the Node.js service to pass its configured health check before starting Nginx.

## Screenshots

| Docker Compose Container Status | Docker Network Inspection |
|:---:|:---:|
| ![Docker Compose container status](docs/screenshots/container-status.png) | ![Docker network inspection](docs/screenshots/docker-network.png) |
| HTTP Application Access | Docker Setup and Troubleshooting |
| ![Node.js application accessed through localhost](docs/screenshots/http-access.png) | ![Docker application troubleshooting](docs/screenshots/docker-setup.png) |

## Installation and Deployment

### Prerequisites

Install:

- Docker Desktop
- Docker Compose
- OpenSSL

Verify the installations:

```bash
docker --version
docker compose version
openssl version
```

### Clone the Repository

```bash
git clone https://github.com/umararshad0/docker-nodejs-nginx.git
cd docker-nodejs-nginx
```

### Generate a Local TLS Certificate

The project uses a self-signed certificate for local HTTPS testing.

Create the certificate directory:

```bash
mkdir -p nginx/certs
```

Generate the certificate and private key:

```bash
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout nginx/certs/server.key \
  -out nginx/certs/server.crt \
  -subj "/CN=localhost" \
  -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"
```

Restrict access to the private key:

```bash
chmod 600 nginx/certs/server.key
```

The certificate and key are intended for local testing and should not be committed to the repository.

### Build and Start the Services

```bash
docker compose up -d --build
```

Check the service status:

```bash
docker compose ps
```

The Node.js service should report a healthy status before Nginx starts.

## Application Verification

### Access Through HTTPS

Open the application:

```text
https://localhost:8443
```

Because the certificate is self-signed, the browser will display a certificate warning. This is expected for the local demonstration.

Alternatively, run:

```bash
curl -k https://localhost:8443
```

The `-k` option disables certificate verification and is suitable only for this local self-signed certificate test. Do not use it for production requests.

### Example Application Response

```json
{
  "message": "Hello from the Node.js container!",
  "hostname": "container-id",
  "port": 3000
}
```

### Test the Health Endpoint

```bash
curl -k https://localhost:8443/health
```

Expected response:

```json
{
  "status": "ok"
}
```

### Verify HTTP Redirection

The HTTP endpoint redirects requests to HTTPS:

```bash
curl -I http://localhost:8080
```

## Troubleshooting

### Diagnosing a 502 Bad Gateway

A `502 Bad Gateway` response can occur when Nginx cannot communicate with its upstream Node.js application.

Start by checking the service status:

```bash
docker compose ps
```

Inspect Nginx logs:

```bash
docker compose logs nginx --tail=20
```

Inspect Node.js logs:

```bash
docker compose logs node-app
```

If the Node.js service is stopped, restore it:

```bash
docker compose start node-app
```

Verify the application again:

```bash
curl -k https://localhost:8443
```

### Example Failure and Recovery Scenario

During testing, the Node.js container was intentionally stopped while Nginx remained running.

The application request returned:

```text
502 Bad Gateway
```

The issue was investigated using:

```bash
docker compose ps
docker compose logs nginx --tail=20
```

The Nginx logs indicated that the upstream Node.js service was unavailable.

The Node.js service was restored:

```bash
docker compose start node-app
```

A subsequent request confirmed that the application was reachable again.

The troubleshooting process:

```text
502 Bad Gateway
       |
       v
Check service status
       |
       v
Inspect reverse-proxy logs
       |
       v
Identify unavailable upstream
       |
       v
Restore affected service
       |
       v
Verify end-to-end request
```

## Useful Docker Commands

Check running services:

```bash
docker compose ps
```

View all service logs:

```bash
docker compose logs
```

View Nginx logs:

```bash
docker compose logs nginx
```

View Node.js logs:

```bash
docker compose logs node-app
```

Follow logs in real time:

```bash
docker compose logs -f
```

Validate the Compose configuration:

```bash
docker compose config
```

Stop and remove the services:

```bash
docker compose down
```

Rebuild and restart:

```bash
docker compose up -d --build
```

## Container Persistence and Volumes

Docker containers have writable filesystems associated with their lifecycle. Data stored only inside a container can be lost when that container is removed.

Named Docker volumes provide persistent storage that can survive container replacement.

Volumes are useful for stateful workloads such as:

- Databases
- Uploaded files
- Application-generated data

The Node.js application in this project is stateless and does not require a persistent volume.

## Security Considerations

The architecture keeps the Node.js application behind the Nginx reverse proxy.

Key implementation considerations:

- Only Nginx publishes ports to the host.
- The Node.js application communicates over the internal Docker network.
- The application is not directly exposed through a host-published port.
- Local TLS provides HTTPS testing.
- Certificate and private-key files are excluded from version control.
- Sensitive configuration files such as `.env` are excluded through `.gitignore`.

The self-signed certificate is for local demonstration purposes. A production deployment requires a trusted certificate and appropriate TLS configuration.

## Engineering Areas

- Docker image creation and container execution
- Docker Compose service orchestration
- Port mapping and container networking
- Docker DNS and service discovery
- Nginx reverse proxy configuration
- HTTP-to-HTTPS redirection
- Local TLS certificate generation
- Docker health checks
- Service dependency management
- Container logs and troubleshooting
- Diagnosing and recovering from upstream failures
- Docker volumes and persistence
- Git and GitHub version control

## Future Improvements

- Production-grade TLS with a trusted certificate
- Environment-based application configuration
- Further Nginx security and performance hardening
- Docker image size and build optimization
- GitHub Actions CI/CD integration
- AWS deployment
- Terraform infrastructure provisioning
- Container monitoring and centralized logging
- Kubernetes deployment

## Project Outcome

This project implements a multi-container web application architecture with Nginx acting as the public entry point and Node.js running as an internal application service.

It demonstrates how Docker Compose, service discovery, health checks, reverse proxying, and local TLS work together to provide a reproducible deployment and a structured approach to diagnosing container communication failures.

## Author

**Umar Arshad** · [GitHub](https://github.com/umararshad0)
