proxy_pass http://backend:8080;
proxy_set_header Host $host;
proxy_set_header X-Forwarded-For $remote_addr;
# Front e API ficam no mesmo endereco: sem Origin o backend nao trata como CORS
proxy_set_header Origin "";
