# Design Document: Auto-Documentation Generator Dashboard

## Overview

The Auto-Documentation Generator Dashboard is a web-based application that analyzes legacy codebases and automatically generates documentation, visual diagrams, and API specifications. The system uses a stateless architecture with client-side processing where possible and temporary file-based storage for server-side operations. The application consists of a React-based frontend dashboard and a Node.js/Express backend API that orchestrates code analysis using language-specific parsers and diagram generation tools.

## Architecture

### High-Level Architecture

```mermaid
graph TB
    subgraph Client["Client Layer (React)"]
        UI[Dashboard UI]
        Upload[Upload Manager]
        Preview[Preview Components]
        Download[Download Manager]
    end
    
    subgraph Server["Server Layer (Node.js/Express)"]
        API[REST API]
        Ingestion[Code Ingestion Service]
        Analysis[Analysis Orchestrator]
        Generator[Documentation Generator]
    end
    
    subgraph Processing["Processing Layer"]
        Python[Python Parser]
        Java[Java Parser]
        JS[JS/TS Parser]
        CSharp[C# Parser]
        Go[Go Parser]
        Diagram[Diagram Generator]
        APISpec[API Spec Extractor]
    end
    
    subgraph Storage["Temporary Storage"]
        FileSystem[File System]
    end
    
    UI --> API
    Upload --> Ingestion
    API --> Ingestion
    API --> Analysis
    Ingestion --> FileSystem
    Analysis --> Python
    Analysis --> Java
    Analysis --> JS
    Analysis --> CSharp
    Analysis --> Go
    Generator --> Diagram
    Generator --> APISpec
    Analysis --> Generator
    Generator --> FileSystem
    Preview --> API
    Download --> API
```

### Technology Stack

**Frontend:**
- React 18+ with TypeScript
- Vite for build tooling
- TailwindCSS for styling
- React Query for data fetching
- Swagger UI React for API spec viewing
- React Markdown for documentation preview

**Backend:**
- Node.js 18+ with Express
- TypeScript
- Multer for file uploads
- Simple-git for Git operations
- Archiver for ZIP creation
- UUID for session management

**Code Analysis:**
- Tree-sitter (universal parser with language grammars)
- Language-specific AST parsers as fallback
- Graphviz (DOT) for diagram generation

## Components and Interfaces

### Frontend Components

#### 1. Upload Component
**Purpose:** Handle code ingestion through multiple methods

**Interface:**
```typescript
interface UploadComponentProps {
  onUploadComplete: (sessionId: string) => void;
  onError: (error: Error) => void;
}

interface UploadMethod {
  type: 'local' | 'zip' | 'git-public' | 'git-private';
  files?: FileList;
  zipFile?: File;
  gitUrl?: string;
  gitToken?: string;
}
```

#### 2. Progress Indicator Component
**Purpose:** Display real-time analysis progress

**Interface:**
```typescript
interface ProgressIndicatorProps {
  sessionId: string;
  onComplete: () => void;
}

interface ProgressState {
  phase: 'ingestion' | 'parsing' | 'analysis' | 'generation' | 'complete';
  percentage: number;
  currentFile?: string;
  message: string;
}
```

#### 3. Preview Components
**Purpose:** Display generated artifacts inline

**Interface:**
```typescript
interface DocumentationPreviewProps {
  sessionId: string;
  searchQuery?: string;
}

interface DiagramViewerProps {
  sessionId: string;
  diagramType: 'dataflow' | 'architecture';
}

interface APISpecViewerProps {
  sessionId: string;
  spec: OpenAPISpec;
}
```

#### 4. Download Manager Component
**Purpose:** Handle artifact downloads

**Interface:**
```typescript
interface DownloadManagerProps {
  sessionId: string;
}

interface DownloadOptions {
  type: 'documentation' | 'diagrams' | 'specifications' | 'bundle';
}
```

### Backend Services

#### 1. Code Ingestion Service
**Purpose:** Accept and prepare code for analysis

**Interface:**
```typescript
class IngestionService {
  async ingestLocalFiles(files: Express.Multer.File[], sessionId: string): Promise<string>;
  async ingestZipArchive(zipFile: Express.Multer.File, sessionId: string): Promise<string>;
  async ingestGitRepository(url: string, token: string | null, sessionId: string): Promise<string>;
  async validateFiles(path: string): Promise<ValidationResult>;
}

interface ValidationResult {
  valid: boolean;
  supportedFiles: string[];
  unsupportedFiles: string[];
}
```

#### 2. Analysis Orchestrator
**Purpose:** Coordinate parsing and analysis across languages

**Interface:**
```typescript
class AnalysisOrchestrator {
  async analyzeCodebase(sessionId: string, progressCallback: ProgressCallback): Promise<AnalysisResult>;
  private async detectLanguages(path: string): Promise<LanguageMap>;
  private async parseFiles(files: FileMap, progressCallback: ProgressCallback): Promise<ParsedData>;
}

interface AnalysisResult {
  modules: ModuleInfo[];
  functions: FunctionInfo[];
  classes: ClassInfo[];
  apis: APIEndpoint[];
  dependencies: DependencyGraph;
}

interface ProgressCallback {
  (phase: string, percentage: number, message: string): void;
}
```

#### 3. Documentation Generator
**Purpose:** Generate documentation artifacts from analysis results

**Interface:**
```typescript
class DocumentationGenerator {
  async generateDocumentation(analysis: AnalysisResult, sessionId: string): Promise<void>;
  async generateDataFlowDiagram(analysis: AnalysisResult, sessionId: string): Promise<string>;
  async generateArchitectureDiagram(analysis: AnalysisResult, sessionId: string): Promise<string>;
  async generateAPISpecification(apis: APIEndpoint[], sessionId: string): Promise<string>;
}
```

#### 4. Language Parsers
**Purpose:** Extract structured information from source code

**Interface:**
```typescript
interface LanguageParser {
  parse(filePath: string, content: string): Promise<ParseResult>;
  extractModules(ast: any): ModuleInfo[];
  extractFunctions(ast: any): FunctionInfo[];
  extractClasses(ast: any): ClassInfo[];
  extractAPIs(ast: any): APIEndpoint[];
}

class PythonParser implements LanguageParser { }
class JavaParser implements LanguageParser { }
class JavaScriptParser implements LanguageParser { }
class CSharpParser implements LanguageParser { }
class GoParser implements LanguageParser { }
```

## Data Models

### Core Data Structures

```typescript
interface ModuleInfo {
  id: string;
  name: string;
  path: string;
  language: string;
  description: string;
  exports: string[];
  imports: ImportInfo[];
}

interface FunctionInfo {
  id: string;
  name: string;
  moduleId: string;
  signature: string;
  parameters: ParameterInfo[];
  returnType: string;
  description: string;
  isPublic: boolean;
}

interface ClassInfo {
  id: string;
  name: string;
  moduleId: string;
  methods: FunctionInfo[];
  properties: PropertyInfo[];
  extends: string | null;
  implements: string[];
  description: string;
}

interface APIEndpoint {
  id: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  path: string;
  handler: string;
  parameters: ParameterInfo[];
  requestBody?: SchemaInfo;
  responses: ResponseInfo[];
  description: string;
}

interface DependencyGraph {
  nodes: DependencyNode[];
  edges: DependencyEdge[];
}

interface DependencyNode {
  id: string;
  name: string;
  type: 'module' | 'class' | 'function';
}

interface DependencyEdge {
  from: string;
  to: string;
  type: 'imports' | 'calls' | 'extends' | 'implements';
}
```

### Session Management

```typescript
interface Session {
  id: string;
  createdAt: Date;
  workingDirectory: string;
  status: 'uploading' | 'analyzing' | 'complete' | 'error';
  progress: ProgressState;
  artifacts: ArtifactPaths;
}

interface ArtifactPaths {
  documentation: string[];
  diagrams: {
    dataflow: { svg: string; dot: string };
    architecture: { svg: string; dot: string };
  };
  specifications: string[];
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*


### Property 1: File upload acceptance
*For any* valid file structure or individual files, when uploaded through the local file upload interface, the system should accept and store all files in the session working directory.
**Validates: Requirements 1.1**

### Property 2: ZIP extraction completeness
*For any* valid ZIP archive containing source files, extracting the archive should result in all contained files being available in the session working directory with the same structure.
**Validates: Requirements 1.2**

### Property 3: File type validation accuracy
*For any* collection of uploaded files, the validation process should correctly identify which files have supported extensions (.py, .java, .js, .ts, .cs, .go) and which do not.
**Validates: Requirements 1.5**

### Property 4: Multi-language parser correctness
*For any* valid source file in a supported language (Python, Java, JavaScript, TypeScript, C#, Go), the corresponding parser should successfully extract at least the basic structural elements (modules, functions, classes) without errors.
**Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5**

### Property 5: Documentation format validity
*For any* analysis result, the generated documentation should be valid Markdown that can be parsed without errors.
**Validates: Requirements 3.1**

### Property 6: Module documentation completeness
*For any* set of detected modules in the analysis, the generated documentation should include a summary section for each module.
**Validates: Requirements 3.2**

### Property 7: Function documentation completeness
*For any* set of detected functions in the analysis, the generated documentation should include the function signature with parameters and return type for each function.
**Validates: Requirements 3.3**

### Property 8: Documentation structure preservation
*For any* codebase with a directory structure, the generated documentation should organize content in a way that reflects the original project structure.
**Validates: Requirements 3.4**

### Property 9: Diagram format validity
*For any* generated diagram, both the SVG output should be valid SVG markup and the DOT output should be valid DOT syntax that can be parsed by Graphviz.
**Validates: Requirements 4.3, 4.4**

### Property 10: API endpoint extraction completeness
*For any* detected API endpoint in the codebase, the extraction should capture the HTTP method, path, parameters, and response type information.
**Validates: Requirements 5.1, 5.2**

### Property 11: OpenAPI specification validity
*For any* set of extracted API endpoints, the generated specification should be valid OpenAPI 3.0 format that passes schema validation.
**Validates: Requirements 5.3**

### Property 12: Progress monotonicity
*For any* analysis session, the progress percentage should increase monotonically (never decrease) from 0 to 100 as the analysis proceeds.
**Validates: Requirements 6.2**

### Property 13: Phase transition tracking
*For any* analysis session, when transitioning between phases (ingestion → parsing → analysis → generation → complete), the progress state should reflect each phase change.
**Validates: Requirements 6.3**

### Property 14: Error information display
*For any* error encountered during analysis, the system should provide an error message that includes the error type and relevant context information.
**Validates: Requirements 6.5, 10.4**

### Property 15: Search result accuracy
*For any* search query against generated documentation, all returned results should contain the search term (case-insensitive) and should include highlighting markup.
**Validates: Requirements 7.4, 7.5**

### Property 16: ZIP bundle structure correctness
*For any* generated artifacts, when bundled into a ZIP file, the archive should contain three top-level directories (Documentation/, Diagrams/, Specifications/) with the appropriate files in each.
**Validates: Requirements 8.5**

### Property 17: Session isolation
*For any* two concurrent analysis sessions, operations on one session should not affect the artifacts, progress, or state of the other session.
**Validates: Requirements 9.3**

### Property 18: Temporary file cleanup
*For any* completed or failed analysis session, after a cleanup operation, the session's temporary working directory should be removed from the file system.
**Validates: Requirements 9.4**

### Property 19: Component link generation
*For any* component name (function or class) appearing in documentation text, the system should generate a clickable hyperlink that references the component's detailed section.
**Validates: Requirements 11.1**

### Property 20: Component link navigation
*For any* valid component link, when clicked, the browser should scroll to the corresponding component's detailed section in the documentation.
**Validates: Requirements 11.2, 11.4**

### Property 21: Function summary completeness
*For any* detected function in the analysis, the generated documentation should include a detailed section containing the function's intent summary, dependency list, and call sites.
**Validates: Requirements 12.1, 12.3, 12.4, 12.5**

### Property 22: Class summary completeness
*For any* detected class in the analysis, the generated documentation should include a detailed section containing the class's intent summary, dependency list, and call sites.
**Validates: Requirements 12.2, 12.3, 12.4, 12.5**

### Property 23: Search result accuracy
*For any* search query, all returned results should contain the search term (case-insensitive) in either the component name or its summary.
**Validates: Requirements 13.1, 13.2**

### Property 24: Search result navigation
*For any* search result item, when clicked, the system should navigate to and display the corresponding component's detailed section.
**Validates: Requirements 13.3**

### Property 25: API specification completeness
*For any* detected API endpoint, the generated API documentation should include the HTTP method, path, parameters with types, and response specifications.
**Validates: Requirements 14.1, 14.2, 14.3, 14.4, 14.5**

## Error Handling

### Error Categories

1. **Ingestion Errors**
   - Invalid file formats
   - Corrupted ZIP archives
   - Git clone failures (network, authentication, invalid URL)
   - File size limits exceeded

2. **Parsing Errors**
   - Syntax errors in source files
   - Unsupported language features
   - Encoding issues

3. **Generation Errors**
   - Diagram generation failures
   - Insufficient data for documentation
   - File system write errors

4. **System Errors**
   - Out of memory
   - Disk space exhausted
   - Network timeouts

### Error Handling Strategy

**Client-Side:**
- Display user-friendly error messages with actionable guidance
- Provide retry mechanisms for transient failures
- Validate inputs before submission to reduce server errors
- Show detailed error information in development mode

**Server-Side:**
- Wrap all operations in try-catch blocks with specific error types
- Log errors with context (session ID, operation, stack trace)
- Return structured error responses with HTTP status codes
- Clean up partial artifacts on failure
- Implement timeout mechanisms for long-running operations

**Error Response Format:**
```typescript
interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: any;
    timestamp: string;
  };
}
```

## Testing Strategy

### Unit Testing

The system will use **Jest** as the testing framework for both frontend and backend code.

**Unit Test Coverage:**
- Individual parser functions for each language
- Documentation generation functions
- Diagram generation utilities
- File validation logic
- ZIP creation and extraction
- API endpoint extraction logic
- Session management functions
- Error handling paths

Unit tests will focus on:
- Specific examples demonstrating correct behavior
- Edge cases (empty files, minimal code, maximum complexity)
- Error conditions (invalid input, missing data)
- Integration points between components

### Property-Based Testing

The system will use **fast-check** for property-based testing in TypeScript.

**Property-Based Test Requirements:**
- Each property-based test must run a minimum of 100 iterations
- Each test must be tagged with a comment referencing the correctness property from this design document
- Tag format: `// Feature: auto-doc-generator, Property {number}: {property_text}`
- Each correctness property must be implemented by a single property-based test

**Property Test Coverage:**
- File upload and validation with random file structures
- ZIP extraction with randomly generated archives
- Parser correctness with generated valid code samples
- Documentation generation with random analysis results
- Diagram format validation with random graph structures
- API specification generation with random endpoint definitions
- Progress tracking with simulated analysis phases
- Session isolation with concurrent operations
- Search functionality with random queries and documents

**Generator Strategy:**
- Use smart generators that constrain to valid input spaces
- For code generation: use simplified valid syntax subsets
- For file structures: generate realistic directory hierarchies
- For API endpoints: generate valid HTTP methods and paths
- For concurrent sessions: generate independent session operations

### Integration Testing

- End-to-end upload and analysis workflows
- Multi-language codebase processing
- Complete artifact generation pipeline
- Download and bundle creation
- Error recovery scenarios

### Test Organization

```
tests/
├── unit/
│   ├── parsers/
│   ├── generators/
│   ├── services/
│   └── utils/
├── property/
│   ├── ingestion.property.test.ts
│   ├── parsing.property.test.ts
│   ├── generation.property.test.ts
│   └── session.property.test.ts
└── integration/
    ├── upload-flow.test.ts
    ├── analysis-flow.test.ts
    └── download-flow.test.ts
```

## Performance Considerations

### Scalability Constraints

- Maximum codebase size: 100MB uncompressed
- Maximum file count: 10,000 files
- Session timeout: 30 minutes
- Concurrent sessions: Limited by server resources

### Optimization Strategies

1. **Streaming Processing**: Process files incrementally rather than loading entire codebase into memory
2. **Parallel Parsing**: Use worker threads to parse multiple files concurrently
3. **Caching**: Cache parsed ASTs for files that haven't changed
4. **Lazy Loading**: Load and render documentation sections on-demand in the UI
5. **Compression**: Compress generated artifacts before download

## Security Considerations

1. **Input Validation**
   - Sanitize all file paths to prevent directory traversal
   - Validate Git URLs to prevent SSRF attacks
   - Limit file sizes and counts to prevent DoS
   - Scan uploaded files for malicious content

2. **Authentication**
   - Store Git tokens securely (encrypted in memory, never persisted)
   - Use HTTPS for all Git operations
   - Implement rate limiting on API endpoints

3. **Isolation**
   - Run code analysis in sandboxed environments
   - Use unique session IDs (UUIDs) to prevent session hijacking
   - Isolate session working directories with proper permissions

4. **Data Privacy**
   - Automatically clean up session data after expiration
   - Don't log sensitive information (tokens, code content)
   - Provide clear data retention policies

## Deployment Architecture

### Development Environment
- Frontend: Vite dev server (port 5173)
- Backend: Express server (port 3000)
- Hot reload enabled for both

### Production Environment
- Frontend: Static files served by Express
- Backend: Express server behind reverse proxy (nginx)
- Process manager: PM2 for Node.js
- Logging: Winston with file rotation
- Monitoring: Health check endpoints

### File System Layout
```
/tmp/auto-doc-sessions/
├── {session-id-1}/
│   ├── source/          # Uploaded/cloned code
│   ├── artifacts/       # Generated outputs
│   │   ├── documentation/
│   │   ├── diagrams/
│   │   └── specifications/
│   └── metadata.json    # Session state
└── {session-id-2}/
    └── ...
```

## Future Enhancements

1. **Additional Language Support**: Ruby, PHP, Rust, Kotlin
2. **Custom Templates**: Allow users to customize documentation templates
3. **Incremental Updates**: Support updating documentation for code changes
4. **Collaboration Features**: Share generated documentation via links
5. **Export Formats**: PDF, HTML, Confluence, GitHub Wiki
6. **AI-Enhanced Descriptions**: Use LLMs to generate better descriptions
7. **Dependency Analysis**: Visualize external dependencies and versions
8. **Code Metrics**: Include complexity metrics, test coverage, etc.
