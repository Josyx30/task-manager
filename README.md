# Task Manager API - Dockerized Microservices

This project implements a complete, production-ready Task Management backend infrastructure deployed using Docker Compose. The architecture consists of a Node.js REST API, an Nginx reverse proxy, a PostgreSQL database, and a Redis caching layer.

## Architecture Overview

The system is fully containerized and separated into isolated services:
* **Reverse Proxy:** Nginx (Port 8080) handles incoming HTTP traffic and routes requests to the API.
* **Application Layer:** Node.js Express API (Port 3000) handles business logic and CRUD operations.
* **Database Layer:** PostgreSQL stores persistent task records securely.
* **Caching Layer:** Redis optimizes performance by caching database queries for 30 seconds.

---

## Prerequisites

Ensure you have the following components installed on your system:
* Docker (Engine version 20.10+ recommended)
* Docker Compose V2

---

## How to Run the Project

1. Clone or extract the project repository into your working directory.
2. Ensure your `.env` file is properly configured in the root directory.
3. Start the entire infrastructure by running the following command:

```bash
sudo docker compose up --build
