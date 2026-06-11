# Running the Application

To rebuild and start all services using Docker Compose, run:

```bash
docker compose down && docker compose build && docker compose up
```

### What this command does

1. **`docker compose down`**

   * Stops and removes all running containers, networks, and resources created by Docker Compose.

2. **`docker compose build`**

   * Rebuilds the Docker images based on the latest source code and Dockerfile changes.

3. **`docker compose up`**

   * Creates and starts all services defined in `docker-compose.yml`.

### Alternative: Run in Detached Mode

To run the services in the background:

```bash
docker compose down && docker compose build && docker compose up -d
```

To run the services in the interactive mode:

```bash
docker compose down && docker compose build && docker compose up
```

### Viewing Logs

If running in detached mode, view logs with:

```bash
docker compose logs -f
```

### Stopping the Application

To stop and remove all running containers:

```bash
docker compose down
```
