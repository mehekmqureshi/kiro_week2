import { SessionManager } from '../SessionManager';
import * as fs from 'fs/promises';
import * as path from 'path';

describe('SessionManager', () => {
  let sessionManager: SessionManager;
  const testBaseDir = path.join(process.cwd(), 'tmp', 'test-sessions');

  beforeEach(() => {
    sessionManager = new SessionManager(testBaseDir);
  });

  afterEach(async () => {
    // Cleanup test directories
    try {
      await fs.rm(testBaseDir, { recursive: true, force: true });
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  describe('createSession', () => {
    it('should create a new session with unique ID', async () => {
      const sessionId = await sessionManager.createSession();

      expect(sessionId).toBeDefined();
      expect(typeof sessionId).toBe('string');
      expect(sessionId.length).toBeGreaterThan(0);
    });

    it('should create session directory structure', async () => {
      const sessionId = await sessionManager.createSession();
      const paths = sessionManager.getSessionPaths(sessionId);

      const rootExists = await fs.access(paths.root).then(() => true).catch(() => false);
      const sourceExists = await fs.access(paths.source).then(() => true).catch(() => false);
      const artifactsExists = await fs.access(paths.artifacts).then(() => true).catch(() => false);
      const docsExists = await fs.access(paths.documentation).then(() => true).catch(() => false);
      const diagramsExists = await fs.access(paths.diagrams).then(() => true).catch(() => false);
      const specsExists = await fs.access(paths.specifications).then(() => true).catch(() => false);

      expect(rootExists).toBe(true);
      expect(sourceExists).toBe(true);
      expect(artifactsExists).toBe(true);
      expect(docsExists).toBe(true);
      expect(diagramsExists).toBe(true);
      expect(specsExists).toBe(true);
    });

    it('should initialize session with correct default values', async () => {
      const sessionId = await sessionManager.createSession();
      const session = sessionManager.getSession(sessionId);

      expect(session).toBeDefined();
      expect(session?.id).toBe(sessionId);
      expect(session?.status).toBe('uploading');
      expect(session?.progress.phase).toBe('ingestion');
      expect(session?.progress.percentage).toBe(0);
      expect(session?.artifacts.documentation).toEqual([]);
    });

    it('should persist session metadata to disk', async () => {
      const sessionId = await sessionManager.createSession();
      const paths = sessionManager.getSessionPaths(sessionId);
      const metadataPath = path.join(paths.root, 'metadata.json');

      const metadataExists = await fs.access(metadataPath).then(() => true).catch(() => false);
      expect(metadataExists).toBe(true);

      const metadataContent = await fs.readFile(metadataPath, 'utf-8');
      const metadata = JSON.parse(metadataContent);

      expect(metadata.id).toBe(sessionId);
      expect(metadata.status).toBe('uploading');
    });
  });

  describe('getSession', () => {
    it('should retrieve existing session', async () => {
      const sessionId = await sessionManager.createSession();
      const session = sessionManager.getSession(sessionId);

      expect(session).toBeDefined();
      expect(session?.id).toBe(sessionId);
    });

    it('should return undefined for non-existent session', () => {
      const session = sessionManager.getSession('non-existent-id');
      expect(session).toBeUndefined();
    });
  });

  describe('updateSessionStatus', () => {
    it('should update session status', async () => {
      const sessionId = await sessionManager.createSession();
      await sessionManager.updateSessionStatus(sessionId, 'analyzing');

      const session = sessionManager.getSession(sessionId);
      expect(session?.status).toBe('analyzing');
    });

    it('should throw error for non-existent session', async () => {
      await expect(
        sessionManager.updateSessionStatus('non-existent-id', 'analyzing')
      ).rejects.toThrow('Session non-existent-id not found');
    });
  });

  describe('updateSessionProgress', () => {
    it('should update session progress', async () => {
      const sessionId = await sessionManager.createSession();
      await sessionManager.updateSessionProgress(sessionId, {
        phase: 'parsing',
        percentage: 50,
        message: 'Parsing files...'
      });

      const session = sessionManager.getSession(sessionId);
      expect(session?.progress.phase).toBe('parsing');
      expect(session?.progress.percentage).toBe(50);
      expect(session?.progress.message).toBe('Parsing files...');
    });

    it('should partially update progress', async () => {
      const sessionId = await sessionManager.createSession();
      await sessionManager.updateSessionProgress(sessionId, {
        percentage: 25
      });

      const session = sessionManager.getSession(sessionId);
      expect(session?.progress.phase).toBe('ingestion'); // Should remain unchanged
      expect(session?.progress.percentage).toBe(25);
    });
  });

  describe('loadSession', () => {
    it('should load session from disk', async () => {
      const sessionId = await sessionManager.createSession();
      
      // Create a new session manager instance to simulate restart
      const newSessionManager = new SessionManager(testBaseDir);
      const loadedSession = await newSessionManager.loadSession(sessionId);

      expect(loadedSession).toBeDefined();
      expect(loadedSession?.id).toBe(sessionId);
      expect(loadedSession?.status).toBe('uploading');
    });

    it('should return null for non-existent session', async () => {
      const loadedSession = await sessionManager.loadSession('non-existent-id');
      expect(loadedSession).toBeNull();
    });
  });

  describe('deleteSession', () => {
    it('should delete session and cleanup files', async () => {
      const sessionId = await sessionManager.createSession();
      const paths = sessionManager.getSessionPaths(sessionId);

      await sessionManager.deleteSession(sessionId);

      const session = sessionManager.getSession(sessionId);
      expect(session).toBeUndefined();

      const dirExists = await fs.access(paths.root).then(() => true).catch(() => false);
      expect(dirExists).toBe(false);
    });

    it('should throw error for non-existent session', async () => {
      await expect(
        sessionManager.deleteSession('non-existent-id')
      ).rejects.toThrow('Session non-existent-id not found');
    });
  });
});
