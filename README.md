# 🔐 Fastify OpenID Connect (OIDC) Identity Provider & Auth Server

> **AgilePoint Internship Project**  
> A lightweight, standard-compliant OpenID Connect (OIDC) Identity Provider & Authentication Server built using **Fastify**, **TypeScript**, **`oidc-provider`**, and **MySQL**.

---

## 📋 Overview

This project was developed during my software engineering internship at **AgilePoint**. The core objective was to architect a high-performance, customizable OpenID Connect (OIDC) Identity Provider (IdP) capable of managing user identities, executing OAuth 2.0 / OIDC authorization flows, and handling custom login & consent interaction interfaces.

Rather than relying on black-box identity platforms, this service implements a production-ready authentication engine from first principles—integrating a relational database persistence layer, strict runtime schema validation, password hashing, and custom authorization grant workflows.

---

## ✨ Key Features & Technical Highlights

- **OAuth 2.0 & OpenID Connect 1.0 Provider**: Implements standard authorization endpoints (`/oidc/auth`), token exchange (`/oidc/token`), user discovery (`/.well-known/openid-configuration`), JSON Web Key Sets (JWKS), and userinfo retrieval (`/oidc/me`).
- **Custom Interaction Workflows**: Overrides standard developer screens in `oidc-provider` with tailored HTML/HTTP prompt workflows for user authentication and OAuth scope consent management.
- **Fastify Plugin & Middleware Architecture**: Leverages Fastify v5 for low-overhead routing, integrated with `@fastify/middie` for Express-style middleware bridge (enabling Koa-based `oidc-provider` execution inside Fastify).
- **TypeScript Module Augmentation**: Extends Fastify's type system (`FastifyInstance`) to inject custom singletons (`mysql` pool and `oidc` provider) with end-to-end type safety.
- **Repository Pattern & Persistence**: Decouples business logic from database interactions using a repository pattern over `@fastify/mysql` connection pools with parameterized queries against SQL injection.
- **Type-Safe Validation**: Enforces input validation across authentication endpoints using **Zod** schemas.
- **Secure Password Hashing**: Utilizes **bcrypt** (10 salt rounds) for standard password encryption and verification.

---

## 🛠️ Technology Stack

| Category | Technology / Library | Description |
| :--- | :--- | :--- |
| **Runtime & Language** | [Node.js](https://nodejs.org/) (ESM) / [TypeScript](https://www.typescriptlang.org/) | Strict mode compilation, target `ESNext`, executed via `tsx`. |
| **Web Framework** | [Fastify v5](https://fastify.dev/) | High-performance, low-overhead Node.js web framework. |
| **OIDC / OAuth Core** | [`oidc-provider`](https://github.com/panva/node-oidc-provider) | RFC-compliant OpenID Certified™ implementation of OIDC in Node.js. |
| **Database & Pooling** | MySQL / [`@fastify/mysql`](https://github.com/fastify/fastify-mysql) | Relational persistence with promise-based connection pooling. |
| **Middleware Interop** | [`@fastify/middie`](https://github.com/fastify/fastify-middie) | Middleware bridge for mounting `oidc.callback()` inside Fastify. |
| **Form Parsing** | [`@fastify/formbody`](https://github.com/fastify/fastify-formbody) | URL-encoded form parser for OAuth `application/x-www-form-urlencoded` POST requests. |
| **Schema Validation** | [Zod](https://zod.dev/) | Runtime TypeScript-first schema validation. |
| **Security** | [bcrypt](https://github.com/kelektiv/node.bcrypt.js) | Salted password hashing algorithm. |
| **Logging** | [Pino](https://github.com/pinojs/pino) | Asynchronous JSON logger built into Fastify. |

---

## 🏗️ System Architecture & Codebase Structure

The project follows a layered architecture to maintain clear separation of concerns:

```
src/
├── auth/                       # Authentication Domain
│   ├── auth.controller.ts      # HTTP Handlers (Register, Login, Interaction, OAuth Callback)
│   ├── auth.routes.ts          # Route declarations & Fastify plugin definition
│   ├── auth.schema.ts          # Zod validation schemas & inferred DTO types
│   └── auth.service.ts         # User creation, password hashing, and DB lookup service
├── oidc-config/                # OIDC Engine Configuration
│   └── configuration.ts        # Client definitions, claims mapping, custom interaction URLs, findAccount bridge
├── types/                      # Type System Enhancements
│   └── fastify.d.ts            # TypeScript module augmentation for FastifyInstance
├── utils/                      # Data Access Layer
│   └── user.repo.ts            # UserRepository encapsulating MySQL SQL queries
└── server.ts                   # Application Entrypoint & Dependency Assembly
```

### Component Responsibility Breakdown

- **Entrypoint (`src/server.ts`)**: Boots Fastify logger, initializes MySQL connection pool, creates `UserRepository`, builds OIDC configuration, attaches `oidc` engine to Fastify instance, registers body parsers and routes, and mounts `/oidc` endpoints.
- **OIDC Configuration (`src/oidc-config/configuration.ts`)**: Configures client credentials (`client_id: "my-client"`), supported scopes (`openid`, `profile`, `email`), grant types (`authorization_code`, `refresh_token`), and hooks `findAccount` directly to `UserRepository`.
- **Controller Layer (`src/auth/auth.controller.ts`)**: Manages custom endpoint lifecycles, parses requests, interacts with services, and controls OIDC interaction states via raw response hijacking (`reply.hijack()`) and `oidc.interactionFinished()`.
- **Service Layer (`src/auth/auth.service.ts`)**: Handles core auth logic including password hashing via `bcrypt` and database lookups.
- **Repository Layer (`src/utils/user.repo.ts`)**: Encapsulates SQL queries (`SELECT * FROM users WHERE id = ?`) utilizing parameterized inputs.
- **Type Augmentation (`src/types/fastify.d.ts`)**: Extends Fastify's interface so `fastify.mysql` and `fastify.oidc` are fully typed across the codebase.

---

## 🔄 Protocol Execution & OIDC Interaction Flow

The server implements the complete **OAuth 2.0 Authorization Code Flow** with standard identity interactions:

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant ClientApp as Client Application
    participant AuthServer as Fastify Auth Server (/oidc)
    participant Interaction as Interaction Controller
    participant DB as MySQL Database

    User->>ClientApp: Access Protected App / Click Login
    ClientApp->>AuthServer: GET /oidc/auth?client_id=my-client&response_type=code&scope=openid profile email...
    AuthServer->>AuthServer: Check Session / Prompt Status
    AuthServer-->>User: Redirect to /interaction/:uid (Login Prompt)
    
    User->>Interaction: Submit Login Credentials (email & password)
    Interaction->>DB: Query user by email & verify bcrypt hash
    DB-->>Interaction: User Validated
    Interaction->>AuthServer: oidc.interactionFinished({ login: { accountId } })
    
    AuthServer->>Interaction: Redirect to /interaction/:uid (Consent Prompt)
    Interaction->>Interaction: Create OIDC Grant & attach missing scopes/claims
    Interaction->>AuthServer: oidc.interactionFinished({ consent: { grantId } })
    
    AuthServer-->>ClientApp: Redirect to redirect_uri with Authorization Code (?code=...)
    
    ClientApp->>AuthServer: POST /oidc/token (grant_type=authorization_code, code, client_secret...)
    AuthServer-->>ClientApp: Return JSON { access_token, id_token, refresh_token }
    
    ClientApp->>AuthServer: GET /oidc/me (Header: Authorization: Bearer <access_token>)
    AuthServer->>DB: findAccount(accountId)
    DB-->>AuthServer: User Details
    AuthServer-->>ClientApp: Return User Claims JSON { sub, name, email, email_verified }
```

### OIDC Interaction Lifecycle Key Details

1. **Prompt Resolution**: When a user accesses `/oidc/auth`, the engine checks whether a valid user session exists. If not, it redirects to `/interaction/:uid`.
2. **Login Interaction (`/interaction/:uid/login`)**:
   - The controller renders or receives user credentials.
   - Credentials are verified via `AuthService.findUserByEmail()` and `bcrypt.compare()`.
   - On success, `reply.hijack()` is invoked and `oidc.interactionFinished()` notifies the engine with `{ login: { accountId: user.id } }`.
3. **Consent Interaction**:
   - For consent prompts, an OIDC `Grant` instance is instantiated, populated with granted scopes/claims, saved, and submitted via `oidc.interactionFinished()`.
4. **Token Exchange & Claims Parsing (`/oauth`)**:
   - The `/oauth` endpoint demonstrates token exchange by sending a POST request to `/oidc/token`.
   - The server decodes the resulting JWT `id_token` payload and fetches user profile details from `/oidc/me`.

---

## 🗄️ Database Schema & Persistence

The project relies on a MySQL relational table structure:

```sql
CREATE DATABASE IF NOT EXISTS oidc;
USE oidc;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  email_verified TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

---

## 📍 API Reference

### OIDC Standard Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/.well-known/openid-configuration` | OpenID Provider Discovery Metadata |
| `GET` | `/oidc/jwks` | JSON Web Key Set endpoint for public token verification |
| `GET` | `/oidc/auth` | OAuth 2.0 Authorization Endpoint |
| `POST` | `/oidc/token` | OAuth 2.0 Token Exchange Endpoint |
| `GET` | `/oidc/me` | UserInfo Endpoint (requires Bearer Access Token) |

### Custom Application & Interaction Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/register` | Register a new user (`name`, `email`, `password`) |
| `POST` | `/login` | Standalone login endpoint returning user profile |
| `POST` | `/logout` | User logout endpoint |
| `GET` | `/init` | Helper endpoint redirecting directly to `/oidc/auth` trigger |
| `GET` | `/interaction/:uid` | Displays login form or constructs grant based on prompt type |
| `POST` | `/interaction/:uid/login` | Authenticates user interaction credentials and resolves OIDC prompt |
| `GET` | `/oauth` | Token exchange callback simulator (exchanges code for tokens & claims) |

---

## 🚀 Getting Started

### Prerequisites

- **Node.js**: v18.x or higher
- **MySQL**: v8.0 or compatible instance running on `localhost:3306`

### 1. Installation

Clone the repository and install dependencies:

```bash
git clone <repository-url>
cd auth-server
npm install
```

### 2. Database Setup

Ensure your MySQL server is running and create the `oidc` database and `users` table:

```sql
CREATE DATABASE oidc;

USE oidc;

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  email_verified TINYINT(1) DEFAULT 1
);
```

> **Note**: Update the MySQL connection string in `src/server.ts` if your username or password differs:
> ```ts
> connectionString: "mysql://root:your_password@localhost:3306/oidc"
> ```

### 3. Running the Server

Start the development server with live reload powered by `tsx`:

```bash
npm run dev
```

The OIDC Auth Server will start at:
`http://localhost:3000`

---

## 🧪 Testing the Flow

1. **Register a User**:
   ```bash
   curl -X POST http://localhost:3000/register \
     -H "Content-Type: application/json" \
     -d '{"name": "John Doe", "email": "john@example.com", "password": "securepassword123"}'
   ```

2. **Trigger OIDC Flow**:
   Open a browser and navigate to:
   `http://localhost:3000/init`

3. **Login & Consent**:
   - You will be redirected to the custom login screen at `/interaction/:uid`.
   - Enter your registered email (`john@example.com`) and password (`securepassword123`).
   - After authentication and grant approval, you will be redirected to `/oauth`.

4. **Token & UserInfo Verification**:
   The `/oauth` page will render the exchanged **Access Token**, decoded **ID Token Claims**, and **UserInfo response**.

---

## 💡 Learnings & Key Takeaways from Internship

During my internship at **AgilePoint**, building this custom Auth Server provided deep practical insight into:
1. **OAuth 2.0 / OIDC Specifications**: Understanding state, nonces, authorization codes, ID token signature concepts, and scope-based grant management.
2. **Framework Interoperability**: Bridging Koa-native web components (`oidc-provider`) into Fastify using low-level HTTP response hijacking (`reply.hijack()`).
3. **Clean Code & Architecture**: Applying repository patterns, schema validations, and TypeScript type declarations to build scalable backend microservices.
