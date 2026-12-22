# EC2 demo API

A small todo REST API (Node.js + Express) for learning to deploy on AWS EC2.
Todos are saved to `data/todos.json`, so no database is needed.

    Browser ──▶ port 80: nginx ──▶ port 3000: Node app ──▶ data/todos.json
                                   (kept alive by systemd)

| Method | Path | Body |
|---|---|---|
| GET | `/` and `/health` | |
| GET | `/api/todos` and `/api/todos/:id` | |
| POST | `/api/todos` | `{"title": "Learn EC2"}` |
| PATCH | `/api/todos/:id` | `{"title": "...", "done": true}` (either or both) |
| DELETE | `/api/todos/:id` | |
| GET | `/api/restaurants` (sample data from `src/restaurants.json`) | |

## Run locally

    npm install
    npm test
    PORT=4000 npm run dev      # then open http://localhost:4000

## Deploy to EC2

### 1. Launch an instance (AWS Console → EC2 → Launch instance)

- **AMI:** Ubuntu Server 24.04 LTS
- **Type:** one marked "Free tier eligible" (for example `t3.micro`)
- **Key pair:** create one and download the `.pem` file
- **Security group (inbound):** SSH (22) from **My IP**; HTTP (80) from **Anywhere**

Do not open port 3000: nginx reaches the app from inside the server.
Copy the instance's **Public IPv4 address** when it is running.

### 2. Copy the code up (on your Mac, in this folder)

Set these to your own values. They last until you close that terminal.

    KEY=~/Downloads/my-key.pem
    IP=1.2.3.4

    chmod 400 "$KEY"
    rsync -av --exclude node_modules --exclude data --exclude .git --exclude .env --exclude '*.pem' \
      -e "ssh -i $KEY" ./ ubuntu@$IP:ec2-demo-api/
    ssh -i "$KEY" ubuntu@$IP

### 3. Install Node.js and nginx (on the server)

    sudo apt update
    sudo apt install -y nginx curl
    curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
    sudo apt install -y nodejs
    cd ~/ec2-demo-api
    npm ci --omit=dev

### 4. Run the app as a service (on the server)

    sudo cp deploy/ec2-demo-api.service /etc/systemd/system/
    sudo systemctl daemon-reload
    sudo systemctl enable --now ec2-demo-api
    curl http://127.0.0.1:3000/health

### 5. Put nginx in front (on the server)

    sudo cp deploy/nginx.conf /etc/nginx/sites-available/ec2-demo-api
    sudo ln -sf /etc/nginx/sites-available/ec2-demo-api /etc/nginx/sites-enabled/
    sudo rm -f /etc/nginx/sites-enabled/default
    sudo nginx -t && sudo systemctl reload nginx

Open `http://YOUR_IP/` in your browser. Use `http`, not `https`.

### Deploy a change

Run the `rsync` command from step 2 again, then on the server:

    cd ~/ec2-demo-api && npm ci --omit=dev && sudo systemctl restart ec2-demo-api

## Troubleshooting

| Problem | Check |
|---|---|
| Browser or SSH times out | Security group rules; your own IP may have changed; the public IP changes after stop/start |
| `Permission denied (publickey)` | Right `.pem` file, user is `ubuntu`, `chmod 400` was run |
| 502 Bad Gateway | The app is down: `sudo systemctl status ec2-demo-api` |
| App errors | `sudo journalctl -u ec2-demo-api -n 50` (add `-f` to follow) |
| nginx errors | `sudo tail /var/log/nginx/error.log` |

## Before you leave it running

- **Cost:** stopped instances still pay for disk storage. **Terminate** the instance when finished,
  and set a budget alert under AWS Billing → Budgets.
- **Security:** the API has no login, so anyone with the address can read and change todos.
  Do not store anything private in it.

## What to try next

1. Add a domain and free HTTPS with Certbot (also open port 443).
2. Move the data to Postgres on AWS RDS.
3. Deploy automatically with GitHub Actions.
