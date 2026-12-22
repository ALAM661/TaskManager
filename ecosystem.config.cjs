module.exports = {
    apps: [
        {
            name: "CarrezTaskManager",
            script: "artisan",
            interpreter: "C:/xampp/php/php.exe",
            args: "serve --host=0.0.0.0 --port=8123",
            cwd: "C:/Users/e.eljahid/Desktop/CarrezTaskManager",
            autorestart: true,
            watch: false,
            restart_delay: 3000,
            max_memory_restart: "512M"
        }
    ]
};