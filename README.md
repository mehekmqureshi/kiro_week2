# Auto-Documentation Generator Dashboard

A web-based tool that automatically analyzes legacy codebases and generates comprehensive documentation, visual diagrams, and API specifications.

## Features

- **Multi-source ingestion**: Upload local files, ZIP archives, or Git repositories
- **Multi-language support**: Python, Java, JavaScript/TypeScript, C#, Go
- **Comprehensive documentation**: Markdown documentation with module and function summaries
- **Visual diagrams**: Data-flow and architecture diagrams in SVG/DOT formats
- **API specifications**: OpenAPI/Swagger format specifications
- **Real-time progress**: Track analysis progress in real-time
- **Interactive preview**: Preview documentation, diagrams, and API specs in the dashboard
- **Flexible downloads**: Download artifacts separately or as a complete bundle

## Tech Stack

**Frontend:**
- React 18 with TypeScript
- Vite
- TailwindCSS
- React Query
- Swagger UI React

**Backend:**
- Node.js with Express
- TypeScript
- Tree-sitter for code parsing
- Graphviz for diagram generation

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

```bash
# Install dependencies
npm install

# Start development servers (frontend + backend)
npm run dev
```

The frontend will be available at `http://localhost:5173` and the backend at `http://localhost:3000`.

### Development

```bash
# Run backend only
npm run dev:backend

# Run frontend only
npm run dev:frontend

# Run tests
npm test

# Build for production
npm run build
```

## Project Structure

```
auto-doc-generator/
├── backend/           # Express API server
│   ├── src/
│   │   ├── index.ts
│   │   ├── services/
│   │   ├── parsers/
│   │   └── utils/
│   └── package.json
├── frontend/          # React application
│   ├── src/
│   │   ├── components/
│   │   ├── hooks/
│   │   └── App.tsx
│   └── package.json
└── package.json       # Root workspace config
```

## License

MIT
