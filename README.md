# KozoFlow Backend API

A modern Express.js REST API backend for the KozoFlow workforce and code quality management platform. Built with **Bun** runtime for high performance and **TypeScript** for type safety.

## 🚀 Features

- **Candidate Management** - Full CRUD operations for talent/candidate profiles
- **Code Review Analytics** - Track and analyze code review data with error categorization
- **Smart Chat Integration** - AI-powered chat with RAG (Retrieval Augmented Generation) using Ollama
- **MySQL Database** - Robust data persistence with connection pooling
- **Auto Table Initialization** - Database tables are created automatically on startup

## 📋 Prerequisites

- [Bun](https://bun.sh/) (v1.0+)
- [MySQL](https://www.mysql.com/) (v8.0+)

## 🛠️ Installation

1. **Clone and navigate to the backend directory:**

   ```bash
   cd kozocom-flow-backend
   ```

2. **Install dependencies:**

   ```bash
   bun install
   ```

3. **Configure environment variables:**

   ```bash
   cp .env.example .env
   ```

   Edit `.env` with your configuration:

   ```env
   # Database Configuration
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=your_password_here
   DB_NAME=kozocom_flow

   # AI Service (Python FastAPI)
   AI_SERVICE_URL=http://localhost:6000

   # Server
   PORT=8000
   ```

4. **Start the development server:**

   ```bash
   bun run dev
   ```

   The server will start at `http://localhost:8000`

## 📁 Project Structure

```
kozocom-flow-backend/
├── src/
│   ├── config/
│   │   └── database.ts        # MySQL connection & table initialization
│   ├── routes/
│   │   ├── candidates.ts      # Candidate/Talent management API
│   │   ├── reviews.ts         # Code review analytics API
│   │   └── chat.ts            # AI chatbot integration API
│   ├── services/              # Business logic services
│   └── server.ts              # Express app entry point
├── documents/                 # Document storage
├── package.json
├── tsconfig.json
└── README.md
```

## 🔌 API Endpoints

### Health & Info

| Method | Endpoint   | Description           |
| ------ | ---------- | --------------------- |
| GET    | `/health`  | Health check endpoint |
| GET    | `/api`     | API info and version  |

### Candidates API

| Method | Endpoint                       | Description                     |
| ------ | ------------------------------ | ------------------------------- |
| GET    | `/api/candidates`              | Get all candidates (with search/filter) |
| GET    | `/api/candidates/:id`          | Get candidate by ID             |
| POST   | `/api/candidates`              | Create a new candidate          |
| PUT    | `/api/candidates/:id`          | Update a candidate              |
| DELETE | `/api/candidates/:id`          | Delete a candidate              |
| GET    | `/api/candidates/stats/overview` | Get candidate statistics      |

**Query Parameters for GET `/api/candidates`:**
- `search` - Search by name or role
- `skill` - Filter by skill

### Code Reviews API

| Method | Endpoint              | Description                          |
| ------ | --------------------- | ------------------------------------ |
| GET    | `/api/reviews`        | Get all code reviews (with filters)  |
| POST   | `/api/reviews/ingest` | Ingest new code review data          |
| GET    | `/api/reviews/stats`  | Get aggregated review statistics     |

**Query Parameters:**
- `developer` - Filter by developer name
- `period` - Filter by time period (`week`, `month`)

### Chat API

| Method | Endpoint            | Description                    |
| ------ | ------------------- | ------------------------------ |
| POST   | `/api/chat/query`   | Send a message to AI assistant |
| GET    | `/api/chat/history` | Get chat history by session    |

## 💾 Database Schema

The backend automatically creates the following tables on startup:

### `candidates`

| Column           | Type            | Description                  |
| ---------------- | --------------- | ---------------------------- |
| id               | BIGINT (PK)     | Auto-increment ID            |
| name             | VARCHAR(255)    | Candidate name               |
| email            | VARCHAR(255)    | Email address                |
| current_role     | VARCHAR(100)    | Current job role             |
| years_experience | INT             | Years of experience          |
| skills           | JSON            | Array of skills              |
| raw_cv_text      | MEDIUMTEXT      | Full CV text content         |
| match_score      | DECIMAL(5,2)    | AI matching score (0-100)    |
| vector_id        | VARCHAR(255)    | Vector DB reference          |
| created_at       | TIMESTAMP       | Record creation time         |
| updated_at       | TIMESTAMP       | Last update time             |

### `code_reviews`

| Column            | Type          | Description                    |
| ----------------- | ------------- | ------------------------------ |
| id                | BIGINT (PK)   | Auto-increment ID              |
| developer_name    | VARCHAR(255)  | Developer name                 |
| pr_link           | VARCHAR(255)  | Pull request URL               |
| review_date       | DATE          | Date of review                 |
| total_errors      | INT           | Total error count              |
| error_types       | JSON          | Error breakdown by type        |
| reviewer_comments | TEXT          | Reviewer notes                 |
| created_at        | TIMESTAMP     | Record creation time           |

### `chat_messages`

| Column     | Type                      | Description             |
| ---------- | ------------------------- | ----------------------- |
| id         | BIGINT (PK)               | Auto-increment ID       |
| session_id | VARCHAR(255)              | Chat session identifier |
| role       | ENUM('user','assistant')  | Message sender role     |
| content    | TEXT                      | Message content         |
| created_at | TIMESTAMP                 | Message timestamp       |

## 🧪 Example API Usage

### Create a Candidate

```bash
curl -X POST http://localhost:8000/api/candidates \
  -H "Content-Type: application/json" \
  -d '{
    "name": "John Doe",
    "email": "john.doe@example.com",
    "current_role": "Senior Developer",
    "years_experience": 5,
    "skills": ["TypeScript", "React", "Node.js"],
    "match_score": 85
  }'
```

### Ingest a Code Review

```bash
curl -X POST http://localhost:8000/api/reviews/ingest \
  -H "Content-Type: application/json" \
  -d '{
    "developer_name": "Jane Smith",
    "pr_link": "https://github.com/org/repo/pull/123",
    "review_date": "2026-01-05",
    "total_errors": 5,
    "error_types": {
      "syntax": 2,
      "logic": 2,
      "security": 1
    },
    "reviewer_comments": "Good progress, minor issues found"
  }'
```

### Chat with AI Assistant

```bash
curl -X POST http://localhost:8000/api/chat/query \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Who are the top candidates for React development?",
    "sessionId": "session-123"
  }'
```

## 🔧 Available Scripts

| Command        | Description                           |
| -------------- | ------------------------------------- |
| `bun run dev`  | Start development server with hot reload |
| `bun run build`| Compile TypeScript to JavaScript      |
| `bun run start`| Start production server               |

## 🤖 AI Chat Integration

The chat feature integrates with **Ollama** for local AI capabilities:

1. **Install Ollama** from [ollama.ai](https://ollama.ai/)

2. **Pull the model:**
   ```bash
   ollama pull llama3.2
   ```

3. **Configure** (optional) in `.env`:
   ```env
   OLLAMA_BASE_URL=http://localhost:11434
   OLLAMA_MODEL=llama3.2
   ```

The chat system uses RAG to enhance responses with data from the database, providing context-aware answers about candidates and code reviews.

## 🔒 CORS Configuration

The server is configured to accept requests from:
- `http://localhost:3000` (Next.js frontend)
- `http://localhost:5173` (Vite frontend)

To add more origins, modify `src/server.ts`:

```typescript
app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:5173', 'your-origin'],
  credentials: true
}));
```

## 📝 License

This project is private and proprietary.

---

**KozoFlow** - Streamlining workforce and code quality management 🚀