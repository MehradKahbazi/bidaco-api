<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ pnpm install
```

## Compile and run the project

```bash
# development
$ pnpm run start

# watch mode
$ pnpm run start:dev

# production mode
$ pnpm run start:prod
```

## Run tests

```bash
# unit tests
$ pnpm run test

# e2e tests
$ pnpm run test:e2e

# test coverage
$ pnpm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ pnpm install -g @nestjs/mau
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

# E-commerce Backend Architecture

## Stack

- NestJS
- TypeScript
- TypeORM
- MySQL
- JWT
- Argon2
- Passport
- Google OAuth
- OTP authentication

---

# Architecture Overview

The application follows a modular, stateless REST API architecture.

```text
Client
  │
  ▼
CORS
  │
  ▼
API Prefix
/api
  │
  ▼
API Version
/v1
  │
  ▼
ValidationPipe
  │
  ▼
Global JWT Guard
  │
  ├────────────── Public ──────────────┐
  │                                    │
  ▼                                    ▼
Authenticated                       Controller
  │                                    │
  ▼                                    ▼
RolesGuard                           Service
  │                                    │
  └───────────────► Controller ◄───────┘
                       │
                       ▼
                    TypeORM
                       │
                       ▼
                    MySQL
                       │
                       ▼
                  Response
                       │
                       ▼
             ResponseInterceptor
```

---

# Request Lifecycle

Every HTTP request follows this general lifecycle:

```text
Request
  ↓
CORS
  ↓
API Prefix
  ↓
API Versioning
  ↓
ValidationPipe
  ↓
Global JWT Guard
  ↓
RolesGuard
  ↓
Controller
  ↓
Service
  ↓
Repository / TypeORM
  ↓
MySQL
  ↓
Service
  ↓
Controller
  ↓
ResponseInterceptor
  ↓
Standard API Response
```

Exceptions follow a separate global path:

```text
Exception
   ↓
Global Exception Filter
   ↓
Standard Error Response
   ↓
requestId
```

---

# Authentication Architecture

Authentication is stateless and JWT-based.

A user may authenticate through multiple methods while remaining associated with a single `users` record.

Supported methods:

1. Mobile OTP
2. Password
3. Google OAuth

```text
                         ┌──────────────┐
                         │     USER     │
                         │   users.id   │
                         └──────┬───────┘
                                │
              ┌─────────────────┼─────────────────┐
              │                 │                 │
              ▼                 ▼                 ▼
        AuthAccount         AuthAccount        OTP Request
         PASSWORD            GOOGLE            mobile based
              │                 │                 │
              └─────────────────┼─────────────────┘
                                ▼
                         JWT Access Token
```

## Password Authentication

Password authentication is intended as a traditional authentication option.

The user can authenticate using:

```text
mobile + password
```

and the architecture can also support:

```text
email + password
```

if enabled by the authentication service.

Passwords are never stored as plaintext.

They are hashed using Argon2.

```text
Password
   ↓
Argon2
   ↓
password_hash
```

The password hash is stored in:

```text
auth_accounts.password_hash
```

with:

```text
provider = PASSWORD
```

For password accounts:

```text
provider_account_id = NULL
```

---

# OTP Authentication

OTP is primarily intended for mobile-based customer authentication.

Typical flow:

```text
POST /api/v1/auth/otp/request
        ↓
Generate OTP
        ↓
Hash OTP
        ↓
Store in otp_requests
        ↓
Send OTP
        ↓
POST /api/v1/auth/otp/verify
        ↓
Verify OTP
        ↓
Find or create User
        ↓
Issue JWT
```

OTP requests are stored separately because OTP is a temporary authentication mechanism rather than a persistent authentication provider.

---

# Google Authentication

Google authentication is implemented through Google OAuth.

The Google account is identified by Google's stable provider account identifier.

```text
Google OAuth
     ↓
Google identity
     ↓
provider_account_id
     ↓
auth_accounts
     ↓
users
     ↓
JWT
```

Google users do not need to have a password.

A Google-only account may therefore contain:

```text
users
├── email
├── mobile = NULL
└── ...

auth_accounts
├── provider = GOOGLE
├── provider_account_id = Google subject
└── password_hash = NULL
```

---

# Account Linking

Different authentication methods must not automatically create duplicate users when a secure match can be established.

Example:

```text
Existing user
mobile = 0912...
email = user@example.com
       │
       │
       ▼
Google login
       │
       ▼
verified Google identity
       │
       ▼
existing user
       │
       ▼
add GOOGLE auth account
```

The result is one user with multiple authentication methods:

```text
User
 ├── OTP
 ├── PASSWORD
 └── GOOGLE
```

Account linking must require a secure identity verification step when an existing account is involved.

---

# Authentication Data Model

## users

Represents the application's actual user.

Important fields:

```text
id
mobile
email
role
status
first_name
last_name
```

Both `mobile` and `email` may be nullable because different authentication methods may provide different identity information.

---

## auth_accounts

Represents a persistent authentication provider attached to a user.

```text
auth_accounts
├── id
├── user_id
├── provider
├── provider_account_id
├── password_hash
├── created_at
├── updated_at
└── deleted_at
```

Supported providers:

```text
PASSWORD
GOOGLE
```

Constraints:

```text
(user_id, provider) UNIQUE

(provider, provider_account_id) UNIQUE
```

---

# ERD

```mermaid
erDiagram

    USERS ||--o{ AUTH_ACCOUNTS : has
    USERS ||--o{ OTP_REQUESTS : requests
    USERS ||--o{ ADDRESSES : has

    USERS ||--o| CARTS : owns
    CARTS ||--o{ CART_ITEMS : contains

    USERS ||--o{ WISHLIST_ITEMS : has
    USERS ||--o{ RECENTLY_VIEWED_PRODUCTS : views

    BRANDS ||--o{ PRODUCTS : owns
    CATEGORIES ||--o{ PRODUCTS : classifies

    PRODUCTS ||--o{ PRODUCT_VARIANTS : has
    PRODUCTS ||--o{ PRODUCT_MEDIA : has
    PRODUCTS ||--o{ PRODUCT_SPECIFICATIONS : has
    PRODUCTS ||--o{ PRODUCT_PRICE_HISTORY : tracks
    PRODUCTS ||--o{ PRODUCT_RELATIONS : relates

    PRODUCT_VARIANTS ||--o{ VARIANT_ATTRIBUTE_VALUES : has
    PRODUCT_VARIANTS ||--o{ CART_ITEMS : added

    USERS ||--o{ ORDERS : places
    ORDERS ||--o{ ORDER_ITEMS : contains
    ORDERS ||--|| ORDER_SHIPPING_ADDRESSES : has

    ORDERS ||--o{ PAYMENTS : has
    PAYMENTS ||--o{ PAYMENT_TRANSACTIONS : records
    ORDERS ||--o{ ORDER_SHIPMENTS : ships

    PRODUCTS ||--o{ REVIEWS : receives
    USERS ||--o{ REVIEWS : writes

    CATALOGS ||--o{ CATALOG_ITEMS : contains
    PRODUCTS ||--o{ CATALOG_ITEMS : included

    BLOG_CATEGORIES ||--o{ BLOG_POST_CATEGORIES : contains
    BLOG_POSTS ||--o{ BLOG_POST_CATEGORIES : categorized

    BLOG_TAGS ||--o{ BLOG_POST_TAGS : tagged
    BLOG_POSTS ||--o{ BLOG_POST_TAGS : has

    BLOG_POSTS ||--o{ BLOG_POST_MEDIA : has
    BLOG_POSTS ||--o{ BLOG_COMMENTS : receives

    USERS ||--o{ BLOG_COMMENTS : writes
```

---

# Authentication Data Flow

## Registration with OTP

```mermaid
sequenceDiagram

    Client->>API: Request OTP
    API->>OTP Service: Generate OTP
    OTP Service->>OTP Service: Hash OTP
    OTP Service->>DB: Store OTP request
    OTP Service-->>Client: OTP sent

    Client->>API: Verify OTP
    API->>DB: Verify OTP
    API->>DB: Find user by mobile

    alt User does not exist
        API->>DB: Create User
    end

    API->>API: Create JWT
    API-->>Client: Access Token
```

---

## Password Login

```mermaid
sequenceDiagram

    Client->>API: Login with mobile/email + password
    API->>DB: Find User
    API->>DB: Find PASSWORD auth account
    API->>API: Verify Argon2 hash
    API->>API: Create JWT
    API-->>Client: Access Token
```

---

## Google Login

```mermaid
sequenceDiagram

    Client->>Google: OAuth
    Google-->>Client: Authorization result
    Client->>API: Google authentication
    API->>Google: Verify identity
    Google-->>API: Verified identity

    API->>DB: Find GOOGLE auth account

    alt Existing Google account
        API->>API: Load User
    else Existing matching user
        API->>DB: Link Google account
    else New user
        API->>DB: Create User
        API->>DB: Create GOOGLE auth account
    end

    API->>API: Create JWT
    API-->>Client: Access Token
```

---

# API Response Standard

## Success

```json
{
  "success": true,
  "data": {},
  "meta": null
}
```

## Paginated

```json
{
  "success": true,
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 153,
    "totalPages": 8
  }
}
```

## Error

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      {
        "field": "mobile",
        "message": "mobile must be a valid mobile number"
      }
    ]
  },
  "meta": {
    "requestId": "..."
  }
}
```

---

# Security Principles

- Authentication is stateless.
- JWT access tokens are used for authenticated API requests.
- Passwords are hashed using Argon2.
- OTP codes are stored hashed.
- OTP requests expire.
- OTP attempts are limited.
- Google identity is verified server-side.
- Authentication providers are linked to a single application user.
- Sensitive authentication data is never returned through normal API responses.
- Role-based authorization is handled separately from authentication.
- Public endpoints explicitly use the `@Public()` decorator.

---

# Core Modules

The backend is organized into modular domains.

```text
src/
├── auth/
├── users/
├── addresses/
├── products/
├── categories/
├── brands/
├── attributes/
├── carts/
├── wishlist/
├── orders/
├── payments/
├── shipping/
├── inventory/
├── coupons/
├── catalogs/
├── pages/
├── blog/
├── reviews/
├── search/
├── seo/
├── health/
├── common/
├── database/
└── security/
```

Authentication infrastructure is centralized in `auth`, while password/OTP hashing and reusable security functionality belongs to `security`.

---

# Health Check

The public health endpoint is:

```text
GET /api/v1/health
```

It verifies application availability and database connectivity.

Successful response:

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "database": "up"
  },
  "meta": null
}
```

A database failure returns HTTP `503 Service Unavailable`.
