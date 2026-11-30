# API quick reference

All routes except register/login require `Authorization: Bearer <accessToken>`.

| Method | Route | Purpose |
|---|---|---|
| POST | `/auth/register` | Create account |
| POST | `/auth/login` | Login |
| GET | `/auth/me` | Current account |
| GET | `/health` | Health check |
| GET | `/workspaces` | List my workspaces |
| POST | `/workspaces` | Create workspace |
| GET | `/workspaces/:id` | Workspace details |
| POST | `/workspaces/:id/members` | Add existing account by email |
| PUT | `/workspaces/:id/document` | Save shared document (REST fallback) |
| POST | `/workspaces/:id/tasks` | Create task |
| PUT | `/tasks/:id` | Update task |
| POST | `/tasks/:id/comments` | Add task comment |
| GET | `/notifications` | List notifications |
| PATCH | `/notifications/:id/read` | Mark notification read |

## Socket.IO events
Client emits: `workspace:join`, `document:update`.
Server emits: `task:created`, `task:updated`, `comment:created`, `activity:new`, `notification:new`, `document:updated`.
