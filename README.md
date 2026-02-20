# Personal Bot Backend

A NestJS backend application for Google OAuth authentication and Google Drive integration with PostgreSQL database.

## Prerequisites

- Node.js 18+
- Docker and Docker Compose
- Google OAuth credentials

## Setup

1. **Clone and install dependencies:**
```bash
npm install
```

2. **Start PostgreSQL with Docker:**
```bash
docker-compose up -d
```

3. **Setup environment variables:**
```bash
cp .env.example .env
# Edit .env with your Google OAuth credentials
```

4. **Setup database:**
```bash
# Generate Prisma client
npx prisma generate

# Run migrations
npx prisma migrate dev --name init
```

5. **Start the application:**
```bash
# Development mode
npm run start:dev

# Production mode
npm run build
npm run start:prod
```

## Database

The application uses PostgreSQL running in Docker on port `5477` (forwarded from container port `5432`).

### Database Commands

```bash
# View database in Prisma Studio
npx prisma studio

# Reset database
npx prisma migrate reset

# Deploy migrations (production)
npx prisma migrate deploy
```

## API Endpoints

- `GET /auth/google` - Initiate Google OAuth flow
- `GET /auth/google/callback` - Handle OAuth callback
- `GET /drive/files` - List Google Drive files (requires authentication)

## Docker

### Run with Docker Compose (Database only)
```bash
docker-compose up -d postgres
```

### Build and run the app with Docker
```bash
# Build image
docker build -t personal-bot-be .

# Run container
docker run -p 4000:4000 --env-file .env personal-bot-be
```

## Development

```bash
# Start with hot reload
npm run start:dev

# Run tests
npm test
npm run test:e2e

# Lint and format
npm run lint
npm run format
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ yarn install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
