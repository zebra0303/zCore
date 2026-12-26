# @zebra/core

[![npm version](https://img.shields.io/npm/v/@zebra/core.svg)](https://www.npmjs.com/package/@zebra/core)

A multi-purpose utility library providing a shared foundation for the BigStone, zlog, and zGo projects. It is designed to be lightweight, framework-agnostic where possible, and highly reusable across different environments.

[🇰🇷 한국어 README](./README.ko.md)

## Features

The library is split into three main entry points to optimize bundle size and ensure environment compatibility:

### 1. Shared (`@zebra/core`)

Framework-agnostic utilities that can run in any environment (Client, Server, Edge).

- **Text Processing**: `stripMarkdown`, `readingTime`, `linkify`.
- **Date Utilities**: `formatDate`, `timeAgo`.
- **Identifiers**: Unique ID generation (`generateId` via `uuidv7`), Slugs (`slug`).
- **Error Handling**: `ApiError`, `handleApiError`, and `createMaskedError` for consistent error structures and safe UI masking.
- **Data Obfuscation**: Lightweight `obfuscate` / `deobfuscate` helpers for client storage.
- **Types**: `ApiResponse`, `PaginatedResponse`.
- **Styling**: Tailwind CSS class merging utility (`cn` using `clsx` and `tailwind-merge`).

### 2. Client (`@zebra/core/client`)

Client-side specific logic and React UI components.

- **UI Components**: `Button`, `Card`, `Input`, `Textarea`, `Badge`, `Modal` (native `<dialog>` with StrictMode guard), `ToastContainer`, `Pagination`, `Skeleton`, `ConfirmModal` (portal, focus trap, Escape handling), `ErrorBoundary`, `LinkifiedText`, `Checkbox`, `Select`, `ToggleSwitch`, `LazyImage`.
- **State Management**: Zustand store factories (`createToastStore`, `createConfirmStore`) for isolated instances.
- **Hooks & Browser Utilities**: Common React hooks (`useClickOutside`) and reference-counted `lockBodyScroll`.
- **API Client**: `ApiClient` for centralized HTTP requests with `credentials`, case-insensitive headers, `retry`, `timeout`, and consistent error parsing.

### 3. Server (`@zebra/core/server`)

Server-side specific utilities for Node.js environments (Express, Hono, etc.).

- **Error Handling**: Standardized HTTP `AppError` hierarchy (`BadRequestError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`, `UnprocessableEntityError`, `TooManyRequestsError`, `InternalServerError`).
- **Security & Networking**: `resolveJwtSecret` (production fail-fast + weak secret rejection), `isPrivateOrReservedIp` (canonical 128-bit IPv6 + RFC 6890 CIDR coverage), `assertSafeUrl`, and `safeFetch` (DNS-pinned anti-rebinding, cross-origin credential stripping, redirect validation).
- **CORS, Slack & Rate Limiting**: `isCorsOriginAllowed` / `parseAllowedOrigins` / `createCorsDelegate` (scheme-aware same-origin + `trustProxy`), `isValidSlackWebhookUrl` / `sendSlackWebhook`, and `extractClientIp` / `createMemoryRateLimiter`.

## Installation

```bash
npm install @zebra/core
```

_Note: You may need to install peer dependencies (`react`, `react-dom`, `zustand`, `lucide-react`) depending on the modules you use._

## Usage

### Using Shared Utilities

```typescript
import { cn, generateId, timeAgo } from "@zebra/core";

const id = generateId();
const className = cn("base-class", conditionalClass && "active-class");
const relativeTime = timeAgo(new Date());
```

### Using Client Components (React)

```tsx
import { Modal, createToastStore, ApiClient } from "@zebra/core/client";

// Initialize a separate toast store for your app
const useToastStore = createToastStore();

function MyComponent() {
  return (
    <Modal isOpen={true} onClose={() => {}}>
      Modal Content
    </Modal>
  );
}
```

### Using Server Utilities

```typescript
import { BadRequestError } from "@zebra/core/server";

function handleRequest(req) {
  if (!req.body.id) {
    throw new BadRequestError("ID is required");
  }
}
```

## Development

```bash
# Install dependencies
npm install

# Build the library (named `bundle` instead of `build` so npm 12 uses prebuilt dist/ without nested git-dep prepare)
npm run bundle

# Run tests
npm run test

# Run linting
npm run lint

# Format code
npm run format
```

### Test Coverage

36 test suites covering 250 tests across shared utilities, UI components, error boundaries, stores, API client, JWT secret resolution, SSRF protection, CORS, Slack webhooks, and rate limiting.

## License

MIT
