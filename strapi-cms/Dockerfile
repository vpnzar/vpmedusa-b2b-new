FROM node:20

RUN apt-get update && apt-get install -y \
    build-essential \
    python3 \
    libvips42 \
    libvips-dev \
    pkg-config \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /srv/app

COPY package*.json ./

# Встанови залежності
RUN npm install --legacy-peer-deps && \
    npm install sharp --save

COPY . .

EXPOSE 1337

CMD ["npm", "run", "develop"]