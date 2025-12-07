import { v4 as uuidv4 } from 'uuid';
import * as fs from 'fs/promises';
import * as path from 'path';
import { Session, SessionMetadata, ProgressState, ArtifactPaths } from '../types/session';

export class SessionManager {
  private sessions: Map<string, Session> = new Map();
  private baseDirectory: string;

  constructor(baseDirectory: string = path.join(process.cwd(), 'tmp', 'auto-doc-sessions')) {
    this.baseDirectory = baseDirectory;
  }

  /**
   * Create a new session with a unique ID
   */
  async createSession(): Promise<string> {
    const sessionId = uuidv4();
    const workingDirectory = path.join(this.baseDirectory, sessionId);

    // Create directory structure
    await this.createSessionDirectories(workingDirectory);

    const session: Session = {
      id: sessionId,
      createdAt: new Date(),
      workingDirectory,
      status: 'uploading',
      progress: {
        phase: 'ingestion',
        percentage: 0,
        message: 'Initializing session...'
      },
      artifacts: {
        documentation: [],
        diagrams: {
          dataflow: { svg: '', dot: '' },
          architecture: { svg: '', dot: '' }
        },
        specifications: []
      }
    };

    this.sessions.set(sessionId, session);
    await this.persistSessionMetadata(session);

    return sessionId;
  }

  /**
   * Get session by ID
   */
  getSession(sessionId: string): Session | undefined {
    return this.sessions.get(sessionId);
  }

  /**
   * Update session status
   */
  async updateSessionStatus(
    sessionId: string,
    status: Session['status']
  ): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }

    session.status = status;
    await this.persistSessionMetadata(session);
  }

  /**
   * Update session progress
   */
  async updateSessionProgress(
    sessionId: string,
    progress: Partial<ProgressState>
  ): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }

    session.progress = { ...session.progress, ...progress };
    await this.persistSessionMetadata(session);
  }

  /**
   * Update session artifacts
   */
  async updateSessionArtifacts(
    sessionId: string,
    artifacts: Partial<ArtifactPaths>
  ): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }

    session.artifacts = { ...session.artifacts, ...artifacts };
    await this.persistSessionMetadata(session);
  }

  /**
   * Get session working directory paths
   */
  getSessionPaths(sessionId: string) {
    const workingDirectory = path.join(this.baseDirectory, sessionId);
    return {
      root: workingDirectory,
      source: path.join(workingDirectory, 'source'),
      artifacts: path.join(workingDirectory, 'artifacts'),
      documentation: path.join(workingDirectory, 'artifacts', 'documentation'),
      diagrams: path.join(workingDirectory, 'artifacts', 'diagrams'),
      specifications: path.join(workingDirectory, 'artifacts', 'specifications')
    };
  }

  /**
   * Load session from disk
   */
  async loadSession(sessionId: string): Promise<Session | null> {
    try {
      const metadataPath = path.join(this.baseDirectory, sessionId, 'metadata.json');
      const data = await fs.readFile(metadataPath, 'utf-8');
      const metadata: SessionMetadata = JSON.parse(data);

      const session: Session = {
        ...metadata,
        createdAt: new Date(metadata.createdAt)
      };

      this.sessions.set(sessionId, session);
      return session;
    } catch (error) {
      return null;
    }
  }

  /**
   * Delete session and cleanup files
   */
  async deleteSession(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }

    // Remove from memory
    this.sessions.delete(sessionId);

    // Remove from disk
    try {
      await fs.rm(session.workingDirectory, { recursive: true, force: true });
    } catch (error) {
      console.error(`Failed to delete session directory: ${error}`);
    }
  }

  /**
   * Create session directory structure
   */
  private async createSessionDirectories(workingDirectory: string): Promise<void> {
    await fs.mkdir(workingDirectory, { recursive: true });
    await fs.mkdir(path.join(workingDirectory, 'source'), { recursive: true });
    await fs.mkdir(path.join(workingDirectory, 'artifacts'), { recursive: true });
    await fs.mkdir(path.join(workingDirectory, 'artifacts', 'documentation'), { recursive: true });
    await fs.mkdir(path.join(workingDirectory, 'artifacts', 'diagrams'), { recursive: true });
    await fs.mkdir(path.join(workingDirectory, 'artifacts', 'specifications'), { recursive: true });
  }

  /**
   * Persist session metadata to disk
   */
  private async persistSessionMetadata(session: Session): Promise<void> {
    const metadataPath = path.join(session.workingDirectory, 'metadata.json');
    const metadata: SessionMetadata = {
      ...session,
      createdAt: session.createdAt.toISOString()
    };

    await fs.writeFile(metadataPath, JSON.stringify(metadata, null, 2), 'utf-8');
  }
}
