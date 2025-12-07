import * as fs from 'fs/promises';
import * as path from 'path';
import AdmZip from 'adm-zip';
import simpleGit from 'simple-git';
import { ValidationResult, SUPPORTED_EXTENSIONS } from '../types/ingestion';

interface UploadedFile {
  originalname: string;
  buffer: Buffer;
}

export class IngestionService {
  /**
   * Ingest local files into session directory
   */
  async ingestLocalFiles(
    files: UploadedFile[],
    targetDirectory: string
  ): Promise<string> {
    await fs.mkdir(targetDirectory, { recursive: true });

    for (const file of files) {
      const targetPath = path.join(targetDirectory, file.originalname);
      const targetDir = path.dirname(targetPath);
      
      await fs.mkdir(targetDir, { recursive: true });
      await fs.writeFile(targetPath, file.buffer);
    }

    return targetDirectory;
  }

  /**
   * Ingest and extract ZIP archive
   */
  async ingestZipArchive(
    zipFile: UploadedFile,
    targetDirectory: string
  ): Promise<string> {
    await fs.mkdir(targetDirectory, { recursive: true });

    const zip = new AdmZip(zipFile.buffer);
    zip.extractAllTo(targetDirectory, true);

    return targetDirectory;
  }

  /**
   * Clone Git repository (public or private with token)
   */
  async ingestGitRepository(
    url: string,
    targetDirectory: string,
    token?: string
  ): Promise<string> {
    await fs.mkdir(targetDirectory, { recursive: true });

    // If token is provided, inject it into the URL
    let cloneUrl = url;
    if (token) {
      // Handle GitHub URLs
      if (url.includes('github.com')) {
        cloneUrl = url.replace('https://', `https://${token}@`);
      }
      // Handle GitLab URLs
      else if (url.includes('gitlab.com')) {
        cloneUrl = url.replace('https://', `https://oauth2:${token}@`);
      }
    }

    const git = simpleGit();
    await git.clone(cloneUrl, targetDirectory);

    return targetDirectory;
  }

  /**
   * Validate files in directory
   */
  async validateFiles(directoryPath: string): Promise<ValidationResult> {
    const allFiles = await this.getAllFiles(directoryPath);
    
    const supportedFiles: string[] = [];
    const unsupportedFiles: string[] = [];

    for (const file of allFiles) {
      const ext = path.extname(file).toLowerCase();
      if (SUPPORTED_EXTENSIONS.includes(ext)) {
        supportedFiles.push(file);
      } else {
        unsupportedFiles.push(file);
      }
    }

    return {
      valid: supportedFiles.length > 0,
      supportedFiles,
      unsupportedFiles
    };
  }

  /**
   * Recursively get all files in directory
   */
  private async getAllFiles(dirPath: string, arrayOfFiles: string[] = []): Promise<string[]> {
    try {
      const files = await fs.readdir(dirPath);

      for (const file of files) {
        const filePath = path.join(dirPath, file);
        const stat = await fs.stat(filePath);

        if (stat.isDirectory()) {
          // Skip common directories that shouldn't be analyzed
          if (!['node_modules', '.git', 'dist', 'build', '.next', 'coverage'].includes(file)) {
            arrayOfFiles = await this.getAllFiles(filePath, arrayOfFiles);
          }
        } else {
          arrayOfFiles.push(filePath);
        }
      }

      return arrayOfFiles;
    } catch (error) {
      console.error(`Error reading directory ${dirPath}:`, error);
      return arrayOfFiles;
    }
  }
}
