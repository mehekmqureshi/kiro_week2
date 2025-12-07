import { IngestionService } from '../IngestionService';
import * as fs from 'fs/promises';
import * as path from 'path';
import AdmZip from 'adm-zip';

// Mock Multer.File type
interface MockMulterFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}

describe('IngestionService', () => {
  let ingestionService: IngestionService;
  const testBaseDir = path.join(process.cwd(), 'tmp', 'test-ingestion');

  beforeEach(() => {
    ingestionService = new IngestionService();
  });

  afterEach(async () => {
    // Cleanup test directories
    try {
      await fs.rm(testBaseDir, { recursive: true, force: true });
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  describe('ingestLocalFiles', () => {
    it('should ingest local files into target directory', async () => {
      const targetDir = path.join(testBaseDir, 'local-files');
      const mockFiles: MockMulterFile[] = [
        {
          fieldname: 'files',
          originalname: 'test.py',
          encoding: '7bit',
          mimetype: 'text/plain',
          buffer: Buffer.from('print("Hello World")'),
          size: 20
        },
        {
          fieldname: 'files',
          originalname: 'app.js',
          encoding: '7bit',
          mimetype: 'text/plain',
          buffer: Buffer.from('console.log("Hello")'),
          size: 20
        }
      ];

      const result = await ingestionService.ingestLocalFiles(mockFiles as any, targetDir);

      expect(result).toBe(targetDir);

      const pyContent = await fs.readFile(path.join(targetDir, 'test.py'), 'utf-8');
      const jsContent = await fs.readFile(path.join(targetDir, 'app.js'), 'utf-8');

      expect(pyContent).toBe('print("Hello World")');
      expect(jsContent).toBe('console.log("Hello")');
    });

    it('should handle nested file paths', async () => {
      const targetDir = path.join(testBaseDir, 'nested-files');
      const mockFiles: MockMulterFile[] = [
        {
          fieldname: 'files',
          originalname: 'src/utils/helper.ts',
          encoding: '7bit',
          mimetype: 'text/plain',
          buffer: Buffer.from('export const helper = () => {}'),
          size: 30
        }
      ];

      await ingestionService.ingestLocalFiles(mockFiles as any, targetDir);

      const content = await fs.readFile(path.join(targetDir, 'src/utils/helper.ts'), 'utf-8');
      expect(content).toBe('export const helper = () => {}');
    });
  });

  describe('ingestZipArchive', () => {
    it('should extract ZIP archive to target directory', async () => {
      const targetDir = path.join(testBaseDir, 'zip-extract');
      
      // Create a test ZIP file
      const zip = new AdmZip();
      zip.addFile('test.py', Buffer.from('print("test")'));
      zip.addFile('src/app.js', Buffer.from('console.log("app")'));
      const zipBuffer = zip.toBuffer();

      const mockZipFile: MockMulterFile = {
        fieldname: 'zipfile',
        originalname: 'code.zip',
        encoding: '7bit',
        mimetype: 'application/zip',
        buffer: zipBuffer,
        size: zipBuffer.length
      };

      const result = await ingestionService.ingestZipArchive(mockZipFile as any, targetDir);

      expect(result).toBe(targetDir);

      const pyContent = await fs.readFile(path.join(targetDir, 'test.py'), 'utf-8');
      const jsContent = await fs.readFile(path.join(targetDir, 'src/app.js'), 'utf-8');

      expect(pyContent).toBe('print("test")');
      expect(jsContent).toBe('console.log("app")');
    });
  });

  describe('validateFiles', () => {
    it('should identify supported and unsupported files', async () => {
      const targetDir = path.join(testBaseDir, 'validation');
      await fs.mkdir(targetDir, { recursive: true });

      // Create test files
      await fs.writeFile(path.join(targetDir, 'test.py'), 'print("test")');
      await fs.writeFile(path.join(targetDir, 'app.js'), 'console.log("app")');
      await fs.writeFile(path.join(targetDir, 'data.json'), '{}');
      await fs.writeFile(path.join(targetDir, 'README.md'), '# README');

      const result = await ingestionService.validateFiles(targetDir);

      expect(result.valid).toBe(true);
      expect(result.supportedFiles).toHaveLength(2);
      expect(result.unsupportedFiles).toHaveLength(2);
      
      expect(result.supportedFiles.some(f => f.endsWith('test.py'))).toBe(true);
      expect(result.supportedFiles.some(f => f.endsWith('app.js'))).toBe(true);
      expect(result.unsupportedFiles.some(f => f.endsWith('data.json'))).toBe(true);
      expect(result.unsupportedFiles.some(f => f.endsWith('README.md'))).toBe(true);
    });

    it('should return invalid when no supported files found', async () => {
      const targetDir = path.join(testBaseDir, 'no-supported');
      await fs.mkdir(targetDir, { recursive: true });

      await fs.writeFile(path.join(targetDir, 'data.json'), '{}');
      await fs.writeFile(path.join(targetDir, 'README.md'), '# README');

      const result = await ingestionService.validateFiles(targetDir);

      expect(result.valid).toBe(false);
      expect(result.supportedFiles).toHaveLength(0);
      expect(result.unsupportedFiles).toHaveLength(2);
    });

    it('should handle nested directories', async () => {
      const targetDir = path.join(testBaseDir, 'nested-validation');
      await fs.mkdir(path.join(targetDir, 'src', 'utils'), { recursive: true });

      await fs.writeFile(path.join(targetDir, 'index.ts'), 'export {}');
      await fs.writeFile(path.join(targetDir, 'src', 'app.ts'), 'export {}');
      await fs.writeFile(path.join(targetDir, 'src', 'utils', 'helper.ts'), 'export {}');

      const result = await ingestionService.validateFiles(targetDir);

      expect(result.valid).toBe(true);
      expect(result.supportedFiles).toHaveLength(3);
    });

    it('should skip node_modules and .git directories', async () => {
      const targetDir = path.join(testBaseDir, 'skip-dirs');
      await fs.mkdir(path.join(targetDir, 'node_modules'), { recursive: true });
      await fs.mkdir(path.join(targetDir, '.git'), { recursive: true });

      await fs.writeFile(path.join(targetDir, 'app.js'), 'console.log("app")');
      await fs.writeFile(path.join(targetDir, 'node_modules', 'lib.js'), 'module.exports = {}');
      await fs.writeFile(path.join(targetDir, '.git', 'config'), 'git config');

      const result = await ingestionService.validateFiles(targetDir);

      expect(result.valid).toBe(true);
      expect(result.supportedFiles).toHaveLength(1);
      expect(result.supportedFiles[0]).toContain('app.js');
    });
  });
});
