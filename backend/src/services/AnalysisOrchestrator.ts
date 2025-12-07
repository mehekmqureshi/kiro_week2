import * as fs from 'fs/promises';
import * as path from 'path';
import { ParserFactory } from './parsers/ParserFactory';
import { PythonParser } from './parsers/PythonParser';
import { JavaScriptParser } from './parsers/JavaScriptParser';
import { AnalysisResult, ProgressCallback, DependencyGraph } from '../types/analysis';
import { ModuleInfo, FunctionInfo, ClassInfo, APIEndpoint } from '../types/parser';

export class AnalysisOrchestrator {
  private parserFactory: ParserFactory;

  constructor() {
    this.parserFactory = new ParserFactory();
    
    // Register available parsers
    this.parserFactory.registerParser('python', new PythonParser());
    this.parserFactory.registerParser('javascript', new JavaScriptParser('javascript'));
    this.parserFactory.registerParser('typescript', new JavaScriptParser('typescript'));
  }

  /**
   * Analyze a codebase directory
   */
  async analyzeCodebase(
    sourceDirectory: string,
    progressCallback?: ProgressCallback
  ): Promise<AnalysisResult> {
    const allModules: ModuleInfo[] = [];
    const allFunctions: FunctionInfo[] = [];
    const allClasses: ClassInfo[] = [];
    const allApis: APIEndpoint[] = [];

    // Get all files to analyze
    const files = await this.getAllFiles(sourceDirectory);
    const supportedFiles = files.filter(file => {
      const parser = this.parserFactory.getParserForFile(file);
      return parser !== undefined;
    });

    if (supportedFiles.length === 0) {
      throw new Error('No supported files found for analysis');
    }

    progressCallback?.('parsing', 0, 'Starting file analysis...');

    // Parse each file
    for (let i = 0; i < supportedFiles.length; i++) {
      const file = supportedFiles[i];
      const percentage = Math.round(((i + 1) / supportedFiles.length) * 100);
      const relativePath = path.relative(sourceDirectory, file);
      
      progressCallback?.('parsing', percentage, `Analyzing ${relativePath}...`);

      try {
        const content = await fs.readFile(file, 'utf-8');
        const parser = this.parserFactory.getParserForFile(file);

        if (parser) {
          const result = await parser.parse(file, content);
          allModules.push(...result.modules);
          allFunctions.push(...result.functions);
          allClasses.push(...result.classes);
          allApis.push(...result.apis);
        }
      } catch (error) {
        console.error(`Error parsing ${file}:`, error);
        // Continue with other files
      }
    }

    progressCallback?.('analysis', 100, 'Building dependency graph...');

    // Build dependency graph
    const dependencies = this.buildDependencyGraph(allModules, allClasses);

    progressCallback?.('complete', 100, 'Analysis complete!');

    return {
      modules: allModules,
      functions: allFunctions,
      classes: allClasses,
      apis: allApis,
      dependencies
    };
  }

  /**
   * Get all files in a directory recursively
   */
  private async getAllFiles(dirPath: string, arrayOfFiles: string[] = []): Promise<string[]> {
    try {
      const files = await fs.readdir(dirPath);

      for (const file of files) {
        const filePath = path.join(dirPath, file);
        const stat = await fs.stat(filePath);

        if (stat.isDirectory()) {
          // Skip common directories
          if (!['node_modules', '.git', 'dist', 'build', '.next', 'coverage', '__pycache__'].includes(file)) {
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

  /**
   * Build a dependency graph from modules and classes
   */
  private buildDependencyGraph(
    modules: ModuleInfo[],
    classes: ClassInfo[]
  ): DependencyGraph {
    const nodes = [];
    const edges = [];

    // Add module nodes
    for (const module of modules) {
      nodes.push({
        id: module.id,
        name: module.name,
        type: 'module' as const
      });

      // Add import edges
      for (const imp of module.imports) {
        const targetModule = modules.find(m => m.name === imp.module || m.path.includes(imp.module));
        if (targetModule) {
          edges.push({
            from: module.id,
            to: targetModule.id,
            type: 'imports' as const
          });
        }
      }
    }

    // Add class nodes and inheritance edges
    for (const cls of classes) {
      nodes.push({
        id: cls.id,
        name: cls.name,
        type: 'class' as const
      });

      if (cls.extends) {
        const parentClass = classes.find(c => c.name === cls.extends);
        if (parentClass) {
          edges.push({
            from: cls.id,
            to: parentClass.id,
            type: 'extends' as const
          });
        }
      }

      for (const impl of cls.implements) {
        const interfaceClass = classes.find(c => c.name === impl);
        if (interfaceClass) {
          edges.push({
            from: cls.id,
            to: interfaceClass.id,
            type: 'implements' as const
          });
        }
      }
    }

    return { nodes, edges };
  }
}
