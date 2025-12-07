import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import multer from 'multer';
import { SessionManager } from './services/SessionManager';
import { IngestionService } from './services/IngestionService';
import { AnalysisOrchestrator } from './services/AnalysisOrchestrator';
import { DocumentationGenerator } from './services/DocumentationGenerator';
import { DiagramGenerator } from './services/DiagramGenerator';
import * as path from 'path';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize services
export const sessionManager = new SessionManager();
export const ingestionService = new IngestionService();
export const analysisOrchestrator = new AnalysisOrchestrator();
export const documentationGenerator = new DocumentationGenerator();
export const diagramGenerator = new DiagramGenerator();

// Configure multer for file uploads
const upload = multer({ storage: multer.memoryStorage() });

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Auto-Documentation Generator API' });
});

// Session management endpoints
app.post('/api/session', async (req, res) => {
  try {
    const sessionId = await sessionManager.createSession();
    const session = sessionManager.getSession(sessionId);
    res.json({ sessionId, session });
  } catch (error) {
    res.status(500).json({ error: 'Failed to create session' });
  }
});

app.get('/api/session/:id', async (req, res) => {
  try {
    const { id } = req.params;
    let session = sessionManager.getSession(id);
    
    if (!session) {
      const loadedSession = await sessionManager.loadSession(id);
      if (loadedSession) {
        session = loadedSession;
      }
    }
    
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }
    
    res.json({ session });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve session' });
  }
});

// Upload endpoints
app.post('/api/upload/local', upload.array('files'), async (req, res) => {
  try {
    const sessionId = await sessionManager.createSession();
    const paths = sessionManager.getSessionPaths(sessionId);
    
    if (!req.files || !Array.isArray(req.files)) {
      return res.status(400).json({ error: 'No files provided' });
    }
    
    await ingestionService.ingestLocalFiles(req.files, paths.source);
    const validation = await ingestionService.validateFiles(paths.source);
    
    if (!validation.valid) {
      return res.status(400).json({ 
        error: 'No supported files found',
        validation 
      });
    }
    
    await sessionManager.updateSessionProgress(sessionId, {
      phase: 'ingestion',
      percentage: 100,
      message: 'Files uploaded successfully'
    });
    
    res.json({ sessionId, validation });
  } catch (error) {
    res.status(500).json({ error: 'Failed to upload files' });
  }
});

app.post('/api/upload/zip', upload.single('zipfile'), async (req, res) => {
  try {
    const sessionId = await sessionManager.createSession();
    const paths = sessionManager.getSessionPaths(sessionId);
    
    if (!req.file) {
      return res.status(400).json({ error: 'No ZIP file provided' });
    }
    
    await ingestionService.ingestZipArchive(req.file, paths.source);
    const validation = await ingestionService.validateFiles(paths.source);
    
    if (!validation.valid) {
      return res.status(400).json({ 
        error: 'No supported files found in ZIP',
        validation 
      });
    }
    
    await sessionManager.updateSessionProgress(sessionId, {
      phase: 'ingestion',
      percentage: 100,
      message: 'ZIP extracted successfully'
    });
    
    res.json({ sessionId, validation });
  } catch (error) {
    res.status(500).json({ error: 'Failed to process ZIP file' });
  }
});

app.post('/api/upload/git', async (req, res) => {
  try {
    const { url, token } = req.body;
    
    if (!url) {
      return res.status(400).json({ error: 'Git URL is required' });
    }
    
    const sessionId = await sessionManager.createSession();
    const paths = sessionManager.getSessionPaths(sessionId);
    
    await sessionManager.updateSessionProgress(sessionId, {
      phase: 'ingestion',
      percentage: 50,
      message: 'Cloning repository...'
    });
    
    await ingestionService.ingestGitRepository(url, paths.source, token);
    const validation = await ingestionService.validateFiles(paths.source);
    
    if (!validation.valid) {
      return res.status(400).json({ 
        error: 'No supported files found in repository',
        validation 
      });
    }
    
    await sessionManager.updateSessionProgress(sessionId, {
      phase: 'ingestion',
      percentage: 100,
      message: 'Repository cloned successfully'
    });
    
    res.json({ sessionId, validation });
  } catch (error) {
    res.status(500).json({ error: 'Failed to clone repository' });
  }
});

// Analysis endpoint
app.post('/api/session/:id/analyze', async (req, res) => {
  try {
    const { id } = req.params;
    const session = sessionManager.getSession(id);
    
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const paths = sessionManager.getSessionPaths(id);

    // Update status
    await sessionManager.updateSessionStatus(id, 'analyzing');

    // Run analysis in background
    setImmediate(async () => {
      try {
        // Analyze codebase
        const analysisResult = await analysisOrchestrator.analyzeCodebase(
          paths.source,
          async (phase, percentage, message) => {
            await sessionManager.updateSessionProgress(id, {
              phase: phase as any,
              percentage,
              message
            });
          }
        );

        // Generate documentation
        await sessionManager.updateSessionProgress(id, {
          phase: 'generation',
          percentage: 50,
          message: 'Generating documentation...'
        });

        const docFiles = await documentationGenerator.generateDocumentation(
          analysisResult,
          paths.documentation
        );

        // Generate diagrams
        await sessionManager.updateSessionProgress(id, {
          phase: 'generation',
          percentage: 75,
          message: 'Generating diagrams...'
        });

        const dataflowDot = path.join(paths.diagrams, 'dataflow.dot');
        const architectureDot = path.join(paths.diagrams, 'architecture.dot');
        
        await diagramGenerator.generateDataFlowDiagram(analysisResult, dataflowDot);
        await diagramGenerator.generateArchitectureDiagram(analysisResult, architectureDot);

        // Update session with artifacts
        await sessionManager.updateSessionArtifacts(id, {
          documentation: docFiles,
          diagrams: {
            dataflow: { svg: '', dot: dataflowDot },
            architecture: { svg: '', dot: architectureDot }
          }
        });

        await sessionManager.updateSessionStatus(id, 'complete');
        await sessionManager.updateSessionProgress(id, {
          phase: 'complete',
          percentage: 100,
          message: 'Analysis complete!'
        });
      } catch (error) {
        console.error('Analysis error:', error);
        await sessionManager.updateSessionStatus(id, 'error');
        await sessionManager.updateSessionProgress(id, {
          phase: 'complete',
          percentage: 100,
          message: 'Analysis failed: ' + (error as Error).message
        });
      }
    });

    res.json({ message: 'Analysis started', sessionId: id });
  } catch (error) {
    res.status(500).json({ error: 'Failed to start analysis' });
  }
});

// Progress tracking endpoint
app.get('/api/session/:id/progress', async (req, res) => {
  try {
    const { id } = req.params;
    let session = sessionManager.getSession(id);
    
    if (!session) {
      const loadedSession = await sessionManager.loadSession(id);
      if (loadedSession) {
        session = loadedSession;
      }
    }
    
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }
    
    res.json({ progress: session.progress, status: session.status });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve progress' });
  }
});

// Documentation preview endpoint
app.get('/api/session/:id/documentation', async (req, res) => {
  try {
    const { id } = req.params;
    let session = sessionManager.getSession(id);
    if (!session) {
      const loadedSession = await sessionManager.loadSession(id);
      if (loadedSession) {
        session = loadedSession;
      }
    }
    
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const paths = sessionManager.getSessionPaths(id);
    const fs = await import('fs/promises');
    const path = await import('path');
    
    // Read README.md if it exists
    try {
      const readmePath = path.join(paths.documentation, 'README.md');
      const content = await fs.readFile(readmePath, 'utf-8');
      res.json({ 
        documentation: content,
        files: session.artifacts.documentation 
      });
    } catch (error) {
      res.json({ 
        documentation: '# Documentation\n\nNo documentation generated yet. Please analyze the codebase first.',
        files: [] 
      });
    }
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve documentation' });
  }
});

// Diagram viewing endpoint
app.get('/api/session/:id/diagrams/:type', async (req, res) => {
  try {
    const { id, type } = req.params;
    let session = sessionManager.getSession(id);
    if (!session) {
      const loadedSession = await sessionManager.loadSession(id);
      if (loadedSession) {
        session = loadedSession;
      }
    }
    
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }
    
    if (type !== 'dataflow' && type !== 'architecture') {
      return res.status(400).json({ error: 'Invalid diagram type' });
    }

    const fs = await import('fs/promises');
    const paths = sessionManager.getSessionPaths(id);
    
    try {
      const dotPath = path.join(paths.diagrams, `${type}.dot`);
      const dotContent = await fs.readFile(dotPath, 'utf-8');
      
      res.json({ 
        dot: dotContent,
        type,
        message: 'Diagram generated successfully. Use Graphviz to render SVG.'
      });
    } catch (error) {
      res.json({ 
        dot: 'digraph { label="No diagram generated yet"; }',
        type,
        message: 'Diagram not yet generated'
      });
    }
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve diagram' });
  }
});

// API specification viewing endpoint (placeholder)
app.get('/api/session/:id/specifications', async (req, res) => {
  try {
    const { id } = req.params;
    const session = sessionManager.getSession(id) || await sessionManager.loadSession(id);
    
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }
    
    // TODO: Read generated API specification files
    res.json({ 
      openapi: '3.0.0',
      info: { title: 'API', version: '1.0.0' },
      paths: {},
      message: 'API specification generation coming soon...'
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve specifications' });
  }
});

// File structure endpoint
app.get('/api/session/:id/structure', async (req, res) => {
  try {
    const { id } = req.params;
    let session = sessionManager.getSession(id);
    if (!session) {
      const loadedSession = await sessionManager.loadSession(id);
      if (loadedSession) {
        session = loadedSession;
      }
    }
    
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const paths = sessionManager.getSessionPaths(id);
    const fs = await import('fs/promises');
    
    // Build file tree from source directory
    const buildTree = async (dirPath: string, basePath: string = ''): Promise<any> => {
      const items = await fs.readdir(dirPath, { withFileTypes: true });
      const tree: any[] = [];

      for (const item of items) {
        const fullPath = path.join(dirPath, item.name);
        const relativePath = path.join(basePath, item.name);

        if (item.isDirectory()) {
          // Skip common directories
          if (['node_modules', '.git', 'dist', 'build', '__pycache__'].includes(item.name)) {
            continue;
          }
          
          const children = await buildTree(fullPath, relativePath);
          tree.push({
            name: item.name,
            type: 'folder',
            path: relativePath,
            children
          });
        } else {
          // Only include supported file types
          const ext = path.extname(item.name).toLowerCase();
          if (['.py', '.java', '.js', '.ts', '.jsx', '.tsx', '.cs', '.go'].includes(ext)) {
            tree.push({
              name: item.name,
              type: 'file',
              path: relativePath
            });
          }
        }
      }

      return tree.sort((a, b) => {
        // Folders first, then files
        if (a.type !== b.type) {
          return a.type === 'folder' ? -1 : 1;
        }
        return a.name.localeCompare(b.name);
      });
    };

    try {
      const structure = await buildTree(paths.source);
      res.json({ structure });
    } catch (error) {
      res.json({ structure: [] });
    }
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve file structure' });
  }
});

// Download endpoints (placeholder)
app.get('/api/session/:id/download/:type', async (req, res) => {
  try {
    const { id, type } = req.params;
    const session = sessionManager.getSession(id) || await sessionManager.loadSession(id);
    
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }
    
    // TODO: Implement file downloads
    res.json({ message: `Download ${type} coming soon...` });
  } catch (error) {
    res.status(500).json({ error: 'Failed to download files' });
  }
});

app.get('/api/session/:id/download/bundle', async (req, res) => {
  try {
    const { id } = req.params;
    const session = sessionManager.getSession(id) || await sessionManager.loadSession(id);
    
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }
    
    // TODO: Create and send ZIP bundle
    res.json({ message: 'Bundle download coming soon...' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to create bundle' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

export default app;
