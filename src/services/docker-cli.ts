import { exec } from "child_process";
import { spawn } from "child_process";

class DockerCLI {
    // private run(command: string): Promise<string> {
    //     return new Promise((resolve, reject) => {
    //         exec(command, (error, stdout, stderr) => {
    //             if (error) return reject(stderr || error.message);
    //             resolve(stdout.trim());
    //         });
    //     });
    // }

    private run(command: string): Promise<string> {
        return new Promise((resolve, reject) => {
            console.log("🚀 EXECUTING:", command);

            const child = spawn(command, {
                shell: true,
                stdio: ["inherit", "pipe", "pipe"]
            });

            let output = "";

            child.stdout.on("data", (data) => {
                const text = data.toString();
                process.stdout.write(text); // 🔥 live logs
                output += text;
            });

            child.stderr.on("data", (data) => {
                const text = data.toString();
                process.stderr.write(text); // 🔥 live errors
                output += text;
            });

            child.on("close", (code) => {
                if (code === 0) resolve(output);
                else reject(new Error(output));
            });

            child.on("error", reject);
        });
    }
    /**
     * Pull image
     */
    async pullImage(image: string, tag: string = "latest") {
        const cmd = `docker pull ${image}:${tag}`;
        return this.run(cmd);
    }

    /**
     * Create + run container
     */
    async runContainer(params: {
        image: string;
        tag?: string;
        name: string;
        network?: string;
    }) {
        const imageTag = `${params.image}:${params.tag || "latest"}`;

        const network = params.network
            ? `--network ${params.network}`
            : "";

        const cmd = `docker run -d --name ${params.name} ${network} ${imageTag}`;

        return this.run(cmd);
    }

    /**
     * Stop container
     */
    async stopContainer(name: string) {
        return this.run(`docker stop ${name}`);
    }

    /**
     * Remove container
     */
    async removeContainer(name: string) {
        return this.run(`docker rm -f ${name}`);
    }

    /**
     * Get logs
     */
    async logs(name: string) {
        return this.run(`docker logs ${name}`);
    }

    /**
     * List containers
     */
    async listContainers() {
        return this.run(`docker ps -a`);
    }

    /**
     * Check if a container with the given name exists.
     * If `onlyRunning` is true (default), only checks running containers.
     */
    async containerExists(name: string, onlyRunning: boolean = true) {
        const cmd = onlyRunning
            ? `docker ps --filter "name=${name}" --format "{{.Names}}"`
            : `docker ps -a --filter "name=${name}" --format "{{.Names}}"`;

        const out = await this.run(cmd);
        const lines = out
            .split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean);

        return lines.includes(name);
    }

    async buildImage(params: {
        repoUrl: string;
        outDir: string;
        imageName: string;
    }) {
        const cmd = [
            "docker build",
            `--build-arg REPO_URL=${params.repoUrl}`,
            `--build-arg OUT_DIR=${params.outDir}`,
            `-t ${params.imageName}:latest`,
            `-f src/services/templates/vite/Dockerfile`,
            `src/services/templates/vite`
        ].join(" ");

        console.log("🚀 EXEC:", cmd);

        return this.run(cmd);
    }
}

export const dockerCLI = new DockerCLI();