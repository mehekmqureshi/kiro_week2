import * as fs from 'fs/promises';
import * as path from 'path';
import { AnalysisResult } from '../types/analysis';
import { ModuleInfo, FunctionInfo, ClassInfo } from '../types/parser';

export class DocumentationGenerator {
  /**
   * Generate comprehensive documentation from analysis results
   */
  async generateDocumentation(
    analysis: AnalysisResult,
    outputDirectory: string
  ): Promise<string[]> {
    await fs.mkdir(outputDirectory, { recursive: true });

    const generatedFiles: string[] = [];

    // Generate overview document
    const overviewPath = path.join(outputDirectory, 'README.md');
    await fs.writeFile(overviewPath, this.generateOverview(analysis));
    generatedFiles.push(overviewPath);

    // Group modules by directory
    const modulesByDir = this.groupModulesByDirectory(analysis.modules);

    // Generate documentation for each directory
    for (const [dir, modules] of Object.entries(modulesByDir)) {
      const dirPath = path.join(outputDirectory, dir || 'root');
      await fs.mkdir(dirPath, { recursive: true });

      for (const module of modules) {
        const docPath = path.join(dirPath, `${module.name}.md`);
        await fs.writeFile(docPath, this.generateModuleDocumentation(module, analysis));
        generatedFiles.push(docPath);
      }
    }

    // Generate API documentation if APIs exist
    if (analysis.apis.length > 0) {
      const apiPath = path.join(outputDirectory, 'API.md');
      await fs.writeFile(apiPath, this.generateAPIDocumentation(analysis.apis));
      generatedFiles.push(apiPath);
    }

    return generatedFiles;
  }

  /**
   * Generate overview documentation with high-level prose
   */
  private generateOverview(analysis: AnalysisResult): string {
    const lines: string[] = [];

    lines.push('# Project Documentation');
    lines.push('');
    
    // Project Overview
    lines.push('## Overview');
    lines.push('');
    lines.push(this.generateProjectOverview(analysis));
    lines.push('');

    // Purpose and Architecture
    lines.push('## Purpose');
    lines.push('');
    lines.push(this.generateProjectPurpose(analysis));
    lines.push('');

    // Statistics
    lines.push('## Project Statistics');
    lines.push('');
    lines.push('| Metric | Count |');
    lines.push('|--------|-------|');
    lines.push(`| Modules | ${analysis.modules.length} |`);
    lines.push(`| Functions | ${analysis.functions.length} |`);
    lines.push(`| Classes | ${analysis.classes.length} |`);
    lines.push(`| API Endpoints | ${analysis.apis.length} |`);
    lines.push('');

    // Language breakdown
    const languageCounts = this.getLanguageCounts(analysis.modules);
    lines.push('## Technology Stack');
    lines.push('');
    lines.push('This project uses the following programming languages:');
    lines.push('');
    for (const [lang, count] of Object.entries(languageCounts)) {
      const percentage = ((count / analysis.modules.length) * 100).toFixed(1);
      lines.push(`- **${lang.charAt(0).toUpperCase() + lang.slice(1)}**: ${count} modules (${percentage}%)`);
    }
    lines.push('');

    // Architecture Overview
    lines.push('## Architecture');
    lines.push('');
    lines.push(this.generateArchitectureOverview(analysis));
    lines.push('');

    // Module Structure
    lines.push('## Module Structure');
    lines.push('');
    lines.push('The codebase is organized into the following modules:');
    lines.push('');
    
    // Group modules by layer
    const layers = this.groupModulesByLayer(analysis.modules);
    for (const [layerName, modules] of Object.entries(layers)) {
      lines.push(`### ${layerName}`);
      lines.push('');
      for (const module of modules) {
        const cleanPath = this.cleanModulePath(module.path);
        lines.push(`- **[${module.name}](./${module.name}.md)** - ${cleanPath}`);
        if (module.description) {
          lines.push(`  - ${module.description.split('\n')[0]}`);
        }
      }
      lines.push('');
    }

    // API Overview
    if (analysis.apis.length > 0) {
      lines.push('## API Endpoints');
      lines.push('');
      lines.push(`This application exposes ${analysis.apis.length} HTTP endpoints. See [API.md](./API.md) for detailed specifications.`);
      lines.push('');
      
      // Quick summary by method
      const methodCounts: Record<string, number> = {};
      analysis.apis.forEach(api => {
        methodCounts[api.method] = (methodCounts[api.method] || 0) + 1;
      });
      
      lines.push('**Endpoint Summary:**');
      lines.push('');
      for (const [method, count] of Object.entries(methodCounts)) {
        lines.push(`- ${method}: ${count} endpoint(s)`);
      }
      lines.push('');
    }

    // All Components Summary with detailed counts
    lines.push('## All Components');
    lines.push('');
    lines.push(`This codebase contains **${analysis.functions.length} functions** and **${analysis.classes.length} classes**. Each component has a detailed section below with its purpose, dependencies, and usage.`);
    lines.push('');
    
    lines.push('### Functions');
    lines.push('');
    if (analysis.functions.length > 0) {
      for (const func of analysis.functions) {
        const module = analysis.modules.find(m => m.id === func.moduleId);
        const moduleName = module ? module.name : 'Unknown';
        const summary = this.generateFunctionSummary(func, analysis);
        lines.push(`- **[${func.name}](#${this.createAnchor(func.name)})** (${moduleName}) - ${summary.substring(0, 100)}${summary.length > 100 ? '...' : ''}`);
      }
    } else {
      lines.push('*No functions detected*');
    }
    lines.push('');

    lines.push('### Classes');
    lines.push('');
    if (analysis.classes.length > 0) {
      for (const cls of analysis.classes) {
        const module = analysis.modules.find(m => m.id === cls.moduleId);
        const moduleName = module ? module.name : 'Unknown';
        const summary = this.generateClassSummary(cls, analysis);
        lines.push(`- **[${cls.name}](#${this.createAnchor(cls.name)})** (${moduleName}) - ${summary.substring(0, 100)}${summary.length > 100 ? '...' : ''}`);
      }
    } else {
      lines.push('*No classes detected*');
    }
    lines.push('');

    // Getting Started
    lines.push('## Getting Started');
    lines.push('');
    lines.push('To explore this codebase:');
    lines.push('');
    lines.push('1. Review the module structure above to understand the organization');
    lines.push('2. Click on individual module links to see detailed documentation');
    lines.push('3. Check the API documentation for endpoint specifications');
    lines.push('4. Refer to the architecture and data-flow diagrams for visual representation');
    lines.push('');

    return lines.join('\n');
  }

  /**
   * Clean module path by removing GUID and showing only relevant path
   */
  private cleanModulePath(fullPath: string): string {
    // Remove GUID patterns like "comprehensive-test-89f1797d-..."
    let cleaned = fullPath.replace(/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}[/\\]/gi, '');
    
    // Get the last 3 parts of the path for readability
    const parts = cleaned.split(/[/\\]/);
    if (parts.length > 3) {
      return parts.slice(-3).join('/');
    }
    
    return cleaned;
  }

  /**
   * Generate project overview prose
   */
  private generateProjectOverview(analysis: AnalysisResult): string {
    const parts: string[] = [];
    
    parts.push(`This is a ${this.detectProjectType(analysis)} application consisting of ${analysis.modules.length} modules`);
    
    if (analysis.classes.length > 0) {
      parts.push(`with ${analysis.classes.length} classes`);
    }
    
    if (analysis.functions.length > 0) {
      parts.push(`and ${analysis.functions.length} functions.`);
    } else {
      parts.push('.');
    }
    
    const languages = Object.keys(this.getLanguageCounts(analysis.modules));
    if (languages.length > 1) {
      parts.push(`The project is polyglot, utilizing ${languages.join(', ')}.`);
    } else if (languages.length === 1) {
      parts.push(`The project is written in ${languages[0]}.`);
    }

    return parts.join(' ');
  }

  /**
   * Generate project purpose description
   */
  private generateProjectPurpose(analysis: AnalysisResult): string {
    const parts: string[] = [];
    
    if (analysis.apis.length > 0) {
      parts.push(`This application serves as a web service, exposing ${analysis.apis.length} HTTP endpoints for client interaction.`);
      
      // Detect API patterns
      const hasCRUD = analysis.apis.some(api => 
        ['GET', 'POST', 'PUT', 'DELETE'].includes(api.method)
      );
      
      if (hasCRUD) {
        parts.push('It implements RESTful API patterns for resource management.');
      }
    } else {
      parts.push('This application provides core business logic and data processing capabilities.');
    }

    // Detect common patterns
    const hasDatabase = analysis.modules.some(m => 
      m.name.toLowerCase().includes('db') || 
      m.name.toLowerCase().includes('database') ||
      m.name.toLowerCase().includes('repository')
    );
    
    if (hasDatabase) {
      parts.push('The system includes database integration for persistent data storage.');
    }

    const hasService = analysis.classes.some(c => 
      c.name.toLowerCase().includes('service')
    );
    
    if (hasService) {
      parts.push('Business logic is organized into service layers for separation of concerns.');
    }

    return parts.join(' ');
  }

  /**
   * Generate architecture overview
   */
  private generateArchitectureOverview(analysis: AnalysisResult): string {
    const parts: string[] = [];
    
    const layers = this.groupModulesByLayer(analysis.modules);
    const layerNames = Object.keys(layers);
    
    if (layerNames.length > 1) {
      parts.push(`The application follows a layered architecture with ${layerNames.length} distinct layers: ${layerNames.join(', ')}.`);
    } else {
      parts.push('The application uses a modular architecture.');
    }

    // Detect patterns
    if (analysis.classes.length > 0) {
      parts.push(`Object-oriented design principles are employed with ${analysis.classes.length} classes encapsulating functionality.`);
    }

    // Dependency analysis
    const totalImports = analysis.modules.reduce((sum, m) => sum + m.imports.length, 0);
    const avgImports = (totalImports / analysis.modules.length).toFixed(1);
    
    parts.push(`Modules have an average of ${avgImports} dependencies, indicating ${parseFloat(avgImports) > 5 ? 'high' : 'moderate'} coupling.`);

    return parts.join(' ');
  }

  /**
   * Detect project type based on analysis
   */
  private detectProjectType(analysis: AnalysisResult): string {
    if (analysis.apis.length > 5) {
      return 'web service';
    } else if (analysis.apis.length > 0) {
      return 'API-enabled';
    } else if (analysis.classes.length > analysis.functions.length) {
      return 'object-oriented';
    } else {
      return 'functional';
    }
  }

  /**
   * Group modules by layer (enhanced version)
   */
  private groupModulesByLayer(modules: any[]): Record<string, any[]> {
    const layers: Record<string, any[]> = {};

    for (const module of modules) {
      const parts = module.path.split(/[/\\]/);
      let layer = 'Core';

      // Detect common layer patterns
      const pathLower = module.path.toLowerCase();
      if (pathLower.includes('controller') || pathLower.includes('api') || pathLower.includes('route')) {
        layer = 'API Layer';
      } else if (pathLower.includes('service') || pathLower.includes('business')) {
        layer = 'Service Layer';
      } else if (pathLower.includes('model') || pathLower.includes('entity') || pathLower.includes('schema')) {
        layer = 'Data Layer';
      } else if (pathLower.includes('util') || pathLower.includes('helper') || pathLower.includes('lib')) {
        layer = 'Utilities';
      } else if (pathLower.includes('config')) {
        layer = 'Configuration';
      } else if (parts.length > 1) {
        layer = parts[parts.length - 2] || 'Core';
      }

      if (!layers[layer]) {
        layers[layer] = [];
      }
      layers[layer].push(module);
    }

    return layers;
  }

  /**
   * Generate documentation for a single module
   */
  private generateModuleDocumentation(
    module: ModuleInfo,
    analysis: AnalysisResult
  ): string {
    const lines: string[] = [];

    // Use proper markdown anchor syntax
    lines.push(`# ${module.name}`);
    lines.push('');
    lines.push(`<a id="${this.createAnchor(module.name)}"></a>`);
    lines.push('');
    lines.push(`**Language**: ${module.language}`);
    lines.push(`**Path**: ${this.cleanModulePath(module.path)}`);
    lines.push('');

    // Generate summary
    const summary = this.generateModuleSummary(module, analysis);
    lines.push('## Summary');
    lines.push('');
    lines.push(this.addHyperlinks(summary, analysis));
    lines.push('');

    if (module.description) {
      lines.push('## Description');
      lines.push('');
      lines.push(this.addHyperlinks(module.description, analysis));
      lines.push('');
    }

    // Imports
    if (module.imports.length > 0) {
      lines.push('## Imports');
      lines.push('');
      for (const imp of module.imports) {
        const targetModule = analysis.modules.find(m => m.name === imp.module || m.path.includes(imp.module));
        const moduleLink = targetModule ? `[${imp.module}](#${this.createAnchor(targetModule.name)})` : `\`${imp.module}\``;
        
        if (imp.items.length > 0) {
          const linkedItems = imp.items.map(item => {
            const func = analysis.functions.find(f => f.name === item);
            const cls = analysis.classes.find(c => c.name === item);
            if (func) return `[${item}](#${this.createAnchor(func.name)})`;
            if (cls) return `[${item}](#${this.createAnchor(cls.name)})`;
            return `\`${item}\``;
          });
          lines.push(`- ${moduleLink}: ${linkedItems.join(', ')}`);
        } else {
          lines.push(`- ${moduleLink}`);
        }
      }
      lines.push('');
    }

    // Exports
    if (module.exports.length > 0) {
      lines.push('## Exports');
      lines.push('');
      const linkedExports = module.exports.map(e => {
        const func = analysis.functions.find(f => f.name === e && f.moduleId === module.id);
        const cls = analysis.classes.find(c => c.name === e && c.moduleId === module.id);
        if (func) return `- [${e}](#${this.createAnchor(e)})`;
        if (cls) return `- [${e}](#${this.createAnchor(e)})`;
        return `- \`${e}\``;
      });
      lines.push(linkedExports.join('\n'));
      lines.push('');
    }

    // Functions
    const moduleFunctions = analysis.functions.filter(f => f.moduleId === module.id);
    if (moduleFunctions.length > 0) {
      lines.push('## Functions');
      lines.push('');
      for (const func of moduleFunctions) {
        lines.push(`### ${func.name}`);
        lines.push('');
        lines.push(`<a id="${this.createAnchor(func.name)}"></a>`);
        lines.push('');
        
        // Add intelligent summary with hyperlinks
        lines.push(`**Summary:** ${this.addHyperlinks(this.generateFunctionSummary(func, analysis), analysis)}`);
        lines.push('');
        
        lines.push('```');
        lines.push(func.signature);
        lines.push('```');
        lines.push('');
        if (func.description) {
          lines.push(this.addHyperlinks(func.description, analysis));
          lines.push('');
        }
        if (func.parameters.length > 0) {
          lines.push('**Parameters:**');
          lines.push('');
          for (const param of func.parameters) {
            const optional = param.optional ? ' (optional)' : '';
            const defaultVal = param.defaultValue ? ` = ${param.defaultValue}` : '';
            const typeLink = this.createTypeLink(param.type, analysis);
            lines.push(`- \`${param.name}\`: ${typeLink}${optional}${defaultVal}`);
          }
          lines.push('');
        }
        const returnTypeLink = this.createTypeLink(func.returnType, analysis);
        lines.push(`**Returns:** ${returnTypeLink}`);
        lines.push('');

        // Dependencies with hyperlinks
        if (func.dependencies) {
          if (func.dependencies.internal.length > 0) {
            lines.push('**Internal Dependencies:**');
            lines.push('');
            func.dependencies.internal.forEach(dep => {
              const depFunc = analysis.functions.find(f => f.name === dep);
              const depClass = analysis.classes.find(c => c.name === dep);
              if (depFunc) {
                lines.push(`- [${dep}](#${this.createAnchor(dep)})`);
              } else if (depClass) {
                lines.push(`- [${dep}](#${this.createAnchor(dep)})`);
              } else {
                lines.push(`- \`${dep}\``);
              }
            });
            lines.push('');
          }
          if (func.dependencies.external.length > 0) {
            lines.push('**External Dependencies:**');
            lines.push('');
            func.dependencies.external.forEach(dep => {
              lines.push(`- ${dep}`);
            });
            lines.push('');
          }
        }

        // Call sites with hyperlinks
        if (func.callSites && func.callSites.calledBy.length > 0) {
          lines.push('**Called By:**');
          lines.push('');
          func.callSites.calledBy.forEach(caller => {
            const callerFunc = analysis.functions.find(f => f.id === caller);
            if (callerFunc) {
              lines.push(`- [${callerFunc.name}](#${this.createAnchor(callerFunc.name)})`);
            }
          });
          lines.push('');
        }
      }
    }

    // Classes
    const moduleClasses = analysis.classes.filter(c => c.moduleId === module.id);
    if (moduleClasses.length > 0) {
      lines.push('## Classes');
      lines.push('');
      for (const cls of moduleClasses) {
        lines.push(`### ${cls.name}`);
        lines.push('');
        lines.push(`<a id="${this.createAnchor(cls.name)}"></a>`);
        lines.push('');
        
        // Add intelligent summary with hyperlinks
        lines.push(`**Summary:** ${this.addHyperlinks(this.generateClassSummary(cls, analysis), analysis)}`);
        lines.push('');
        
        if (cls.description) {
          lines.push(this.addHyperlinks(cls.description, analysis));
          lines.push('');
        }
        if (cls.extends) {
          const parentClass = analysis.classes.find(c => c.name === cls.extends);
          const extendsLink = parentClass ? `[${cls.extends}](#${this.createAnchor(cls.extends)})` : `\`${cls.extends}\``;
          lines.push(`**Extends:** ${extendsLink}`);
          lines.push('');
        }
        if (cls.implements.length > 0) {
          const implementsLinks = cls.implements.map(i => {
            const interfaceClass = analysis.classes.find(c => c.name === i);
            return interfaceClass ? `[${i}](#${this.createAnchor(i)})` : `\`${i}\``;
          });
          lines.push(`**Implements:** ${implementsLinks.join(', ')}`);
          lines.push('');
        }

        // Properties
        if (cls.properties.length > 0) {
          lines.push('**Properties:**');
          lines.push('');
          for (const prop of cls.properties) {
            const visibility = prop.isPublic ? 'public' : 'private';
            lines.push(`- \`${prop.name}\`: ${prop.type} (${visibility})`);
          }
          lines.push('');
        }

        // Methods
        if (cls.methods.length > 0) {
          lines.push('**Methods:**');
          lines.push('');
          for (const method of cls.methods) {
            lines.push(`#### ${method.name}`);
            lines.push('');
            lines.push('```');
            lines.push(method.signature);
            lines.push('```');
            lines.push('');
          }
        }
      }
    }

    return lines.join('\n');
  }

  /**
   * Generate comprehensive API documentation
   */
  private generateAPIDocumentation(apis: any[]): string {
    const lines: string[] = [];

    lines.push('# API Specification');
    lines.push('');
    lines.push('## Overview');
    lines.push('');
    lines.push(`This document provides **comprehensive specifications** for all **${apis.length} HTTP endpoints** exposed by this application.`);
    lines.push('');
    lines.push('Each endpoint specification includes:');
    lines.push('- HTTP method and URL path');
    lines.push('- Handler function reference');
    lines.push('- Complete parameter documentation (path, query, body)');
    lines.push('- Response specifications with status codes');
    lines.push('- Example request and response payloads');
    lines.push('');

    // Summary table
    lines.push('## Endpoint Summary');
    lines.push('');
    lines.push('| Method | Path | Handler | Description |');
    lines.push('|--------|------|---------|-------------|');
    
    for (const api of apis) {
      const desc = api.description ? api.description.split('\n')[0].substring(0, 50) : 'N/A';
      lines.push(`| \`${api.method}\` | ${api.path} | \`${api.handler}\` | ${desc} |`);
    }
    lines.push('');

    // Group by resource/path for better organization
    const byResource: Record<string, any[]> = {};
    for (const api of apis) {
      const resource = this.extractResourceName(api.path);
      if (!byResource[resource]) {
        byResource[resource] = [];
      }
      byResource[resource].push(api);
    }

    lines.push('## Detailed Specifications');
    lines.push('');

    for (const [resource, endpoints] of Object.entries(byResource)) {
      lines.push(`### ${resource}`);
      lines.push('');

      for (const endpoint of endpoints) {
        lines.push(`#### \`${endpoint.method}\` ${endpoint.path}`);
        lines.push('');
        
        if (endpoint.description) {
          lines.push(`**Description:** ${endpoint.description}`);
          lines.push('');
        }

        lines.push(`**Handler Function:** \`${endpoint.handler}\``);
        lines.push('');

        // Path Parameters
        const pathParams = this.extractPathParameters(endpoint.path);
        if (pathParams.length > 0) {
          lines.push('**Path Parameters:**');
          lines.push('');
          lines.push('| Parameter | Type | Required | Description |');
          lines.push('|-----------|------|----------|-------------|');
          pathParams.forEach(param => {
            const description = this.generateParameterDescription(param, endpoint);
            lines.push(`| \`${param}\` | string/number | Yes | ${description} |`);
          });
          lines.push('');
        }

        // Query/Body Parameters
        if (endpoint.parameters && endpoint.parameters.length > 0) {
          lines.push('**Request Parameters:**');
          lines.push('');
          lines.push('| Name | Type | Required | Default | Description |');
          lines.push('|------|------|----------|---------|-------------|');
          endpoint.parameters.forEach((param: any) => {
            const required = param.optional ? 'No' : 'Yes';
            const defaultVal = param.defaultValue || '-';
            const description = param.description || this.generateParameterDescription(param.name, endpoint);
            lines.push(`| \`${param.name}\` | \`${param.type}\` | ${required} | ${defaultVal} | ${description} |`);
          });
          lines.push('');
        }

        // Request body example
        if (endpoint.method === 'POST' || endpoint.method === 'PUT' || endpoint.method === 'PATCH') {
          lines.push('**Request Body Example:**');
          lines.push('');
          lines.push('```json');
          if (endpoint.requestBody) {
            lines.push(JSON.stringify(endpoint.requestBody, null, 2));
          } else {
            lines.push(this.generateSampleRequestBody(endpoint));
          }
          lines.push('```');
          lines.push('');
        }

        // Response specifications
        lines.push('**Response Specifications:**');
        lines.push('');
        
        if (endpoint.responses && endpoint.responses.length > 0) {
          lines.push('| Status Code | Description | Response Type |');
          lines.push('|-------------|-------------|---------------|');
          endpoint.responses.forEach((response: any) => {
            const desc = response.description || this.getDefaultResponseDescription(response.statusCode);
            lines.push(`| \`${response.statusCode}\` | ${desc} | JSON |`);
          });
        } else {
          // Default responses based on method
          lines.push('| Status Code | Description | Response Type |');
          lines.push('|-------------|-------------|---------------|');
          
          if (endpoint.method === 'GET') {
            lines.push('| `200` | Success - Returns requested resource(s) | JSON |');
            lines.push('| `404` | Resource not found | JSON |');
          } else if (endpoint.method === 'POST') {
            lines.push('| `201` | Created - Resource successfully created | JSON |');
            lines.push('| `400` | Bad Request - Invalid input data | JSON |');
          } else if (endpoint.method === 'PUT' || endpoint.method === 'PATCH') {
            lines.push('| `200` | Success - Resource updated | JSON |');
            lines.push('| `404` | Resource not found | JSON |');
          } else if (endpoint.method === 'DELETE') {
            lines.push('| `200` | Success - Resource deleted | JSON |');
            lines.push('| `404` | Resource not found | JSON |');
          }
        }
        lines.push('');

        // Response example
        lines.push('**Success Response Example:**');
        lines.push('');
        lines.push('```json');
        lines.push(this.generateSampleResponse(endpoint));
        lines.push('```');
        lines.push('');

        lines.push('---');
        lines.push('');
      }
    }

    // Authentication section if applicable
    lines.push('## Authentication');
    lines.push('');
    lines.push('*Authentication requirements should be documented here if applicable.*');
    lines.push('');

    // Rate limiting section
    lines.push('## Rate Limiting');
    lines.push('');
    lines.push('*Rate limiting policies should be documented here if applicable.*');
    lines.push('');

    return lines.join('\n');
  }

  /**
   * Extract resource name from path
   */
  private extractResourceName(path: string): string {
    const parts = path.split('/').filter(p => p && !p.startsWith(':') && !p.startsWith('{'));
    return parts.length > 0 ? parts[0].charAt(0).toUpperCase() + parts[0].slice(1) : 'Root';
  }

  /**
   * Extract path parameters from URL
   */
  private extractPathParameters(path: string): string[] {
    const params: string[] = [];
    const matches = path.matchAll(/:(\w+)|{(\w+)}/g);
    for (const match of matches) {
      params.push(match[1] || match[2]);
    }
    return params;
  }

  /**
   * Generate intelligent parameter description
   */
  private generateParameterDescription(param: string, endpoint: any): string {
    const paramLower = param.toLowerCase();
    
    if (paramLower === 'id') {
      return 'Unique identifier for the resource';
    } else if (paramLower.endsWith('id')) {
      const resource = paramLower.replace('id', '');
      return `Unique identifier for the ${resource} resource`;
    } else if (paramLower === 'name') {
      return 'Name of the resource';
    } else if (paramLower === 'type') {
      return 'Type or category of the resource';
    } else {
      return `${param.charAt(0).toUpperCase() + param.slice(1)} parameter`;
    }
  }

  /**
   * Generate sample request body
   */
  private generateSampleRequestBody(endpoint: any): string {
    const sample: any = {};
    
    if (endpoint.parameters && endpoint.parameters.length > 0) {
      endpoint.parameters.forEach((param: any) => {
        if (param.type === 'string') {
          sample[param.name] = 'example_value';
        } else if (param.type === 'number' || param.type === 'int') {
          sample[param.name] = 123;
        } else if (param.type === 'boolean' || param.type === 'bool') {
          sample[param.name] = true;
        } else {
          sample[param.name] = 'value';
        }
      });
    } else {
      sample.data = 'example_value';
    }
    
    return JSON.stringify(sample, null, 2);
  }

  /**
   * Generate sample response
   */
  private generateSampleResponse(endpoint: any): string {
    const sample: any = {};
    
    if (endpoint.method === 'GET') {
      sample.data = endpoint.path.includes(':id') ? { id: 1, name: 'Example' } : [{ id: 1, name: 'Example' }];
    } else if (endpoint.method === 'POST') {
      sample.id = 1;
      sample.message = 'Resource created successfully';
    } else if (endpoint.method === 'PUT' || endpoint.method === 'PATCH') {
      sample.message = 'Resource updated successfully';
    } else if (endpoint.method === 'DELETE') {
      sample.message = 'Resource deleted successfully';
    }
    
    return JSON.stringify(sample, null, 2);
  }

  /**
   * Get default response description
   */
  private getDefaultResponseDescription(statusCode: number): string {
    const descriptions: Record<number, string> = {
      200: 'Success',
      201: 'Created',
      204: 'No Content',
      400: 'Bad Request',
      401: 'Unauthorized',
      403: 'Forbidden',
      404: 'Not Found',
      500: 'Internal Server Error'
    };
    return descriptions[statusCode] || 'Response';
  }

  /**
   * Group modules by directory
   */
  private groupModulesByDirectory(modules: ModuleInfo[]): Record<string, ModuleInfo[]> {
    const grouped: Record<string, ModuleInfo[]> = {};

    for (const module of modules) {
      const dir = path.dirname(module.path).split(/[/\\]/).pop() || 'root';
      if (!grouped[dir]) {
        grouped[dir] = [];
      }
      grouped[dir].push(module);
    }

    return grouped;
  }

  /**
   * Get language counts
   */
  private getLanguageCounts(modules: ModuleInfo[]): Record<string, number> {
    const counts: Record<string, number> = {};

    for (const module of modules) {
      counts[module.language] = (counts[module.language] || 0) + 1;
    }

    return counts;
  }

  /**
   * Generate intelligent summary for a module
   */
  private generateModuleSummary(module: ModuleInfo, analysis: AnalysisResult): string {
    const parts: string[] = [];
    
    const moduleFunctions = analysis.functions.filter(f => f.moduleId === module.id);
    const moduleClasses = analysis.classes.filter(c => c.moduleId === module.id);
    const moduleApis = analysis.apis.filter(a => a.handler && moduleFunctions.some(f => f.name === a.handler));

    // Intent
    if (moduleApis.length > 0) {
      parts.push(`This module serves as an API endpoint handler, exposing ${moduleApis.length} HTTP endpoint(s).`);
    } else if (moduleClasses.length > 0) {
      parts.push(`This module defines ${moduleClasses.length} class(es) providing object-oriented functionality.`);
    } else if (moduleFunctions.length > 0) {
      parts.push(`This module provides ${moduleFunctions.length} utility function(s).`);
    } else {
      parts.push(`This module serves as a configuration or data file.`);
    }

    // Primary actions
    if (moduleFunctions.length > 0) {
      const publicFuncs = moduleFunctions.filter(f => f.isPublic);
      if (publicFuncs.length > 0) {
        parts.push(`It exposes ${publicFuncs.length} public function(s) for external use.`);
      }
    }

    // Dependencies
    if (module.imports.length > 0) {
      const externalImports = module.imports.filter(imp => !imp.module.startsWith('.'));
      if (externalImports.length > 0) {
        parts.push(`Depends on ${externalImports.length} external package(s): ${externalImports.slice(0, 3).map(i => i.module).join(', ')}${externalImports.length > 3 ? '...' : ''}.`);
      }
    }

    return parts.join(' ');
  }

  /**
   * Generate intelligent summary for a function
   */
  private generateFunctionSummary(func: FunctionInfo, analysis: AnalysisResult): string {
    const parts: string[] = [];

    // Intent based on name patterns
    const name = func.name.toLowerCase();
    if (name.startsWith('get') || name.startsWith('fetch') || name.startsWith('load')) {
      parts.push('Retrieves data');
    } else if (name.startsWith('set') || name.startsWith('update') || name.startsWith('save')) {
      parts.push('Modifies or persists data');
    } else if (name.startsWith('create') || name.startsWith('add') || name.startsWith('insert')) {
      parts.push('Creates new data or entities');
    } else if (name.startsWith('delete') || name.startsWith('remove')) {
      parts.push('Removes data or entities');
    } else if (name.startsWith('validate') || name.startsWith('check') || name.startsWith('is')) {
      parts.push('Validates or checks conditions');
    } else if (name.startsWith('calculate') || name.startsWith('compute')) {
      parts.push('Performs calculations');
    } else if (name.startsWith('handle') || name.startsWith('process')) {
      parts.push('Handles or processes requests');
    } else {
      parts.push('Performs operations');
    }

    // Parameters
    if (func.parameters.length > 0) {
      const paramNames = func.parameters.slice(0, 3).map(p => p.name).join(', ');
      parts.push(`accepting ${func.parameters.length} parameter(s) (${paramNames}${func.parameters.length > 3 ? '...' : ''})`);
    }

    // Return type
    if (func.returnType && func.returnType !== 'void' && func.returnType !== 'None' && func.returnType !== 'any') {
      parts.push(`and returns ${func.returnType}`);
    }

    // Add dependency info
    if (func.dependencies) {
      const totalDeps = func.dependencies.internal.length + func.dependencies.external.length;
      if (totalDeps > 0) {
        parts.push(`Uses ${totalDeps} dependencies.`);
      }
    }

    // Add call site info
    if (func.callSites && func.callSites.calledBy.length > 0) {
      parts.push(`Called by ${func.callSites.calledBy.length} other component(s).`);
    }

    return parts.join(' ') + (parts[parts.length - 1].endsWith('.') ? '' : '.');
  }

  /**
   * Generate intelligent summary for a class
   */
  private generateClassSummary(cls: ClassInfo, analysis: AnalysisResult): string {
    const parts: string[] = [];

    // Intent
    const name = cls.name.toLowerCase();
    if (name.includes('service')) {
      parts.push('Service class providing business logic operations.');
    } else if (name.includes('controller') || name.includes('handler')) {
      parts.push('Controller class handling requests and responses.');
    } else if (name.includes('model') || name.includes('entity')) {
      parts.push('Data model representing domain entities.');
    } else if (name.includes('repository') || name.includes('dao')) {
      parts.push('Repository class managing data persistence.');
    } else if (name.includes('util') || name.includes('helper')) {
      parts.push('Utility class providing helper functions.');
    } else if (name.includes('manager')) {
      parts.push('Manager class coordinating operations and resources.');
    } else {
      parts.push('Class encapsulating related functionality.');
    }

    // Structure
    if (cls.methods.length > 0) {
      const publicMethods = cls.methods.filter(m => m.isPublic);
      parts.push(`Defines ${publicMethods.length} public method(s)`);
      
      // List key methods
      if (publicMethods.length > 0 && publicMethods.length <= 5) {
        const methodNames = publicMethods.map(m => m.name).join(', ');
        parts.push(`(${methodNames})`);
      }
    }

    if (cls.properties.length > 0) {
      const publicProps = cls.properties.filter(p => p.isPublic);
      parts.push(`and ${publicProps.length} public property/properties`);
    }

    // Inheritance
    if (cls.extends) {
      parts.push(`Extends ${cls.extends}.`);
    }

    if (cls.implements.length > 0) {
      parts.push(`Implements ${cls.implements.join(', ')}.`);
    }

    return parts.join(' ');
  }

  /**
   * Create anchor ID from name
   */
  private createAnchor(name: string): string {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  }

  /**
   * Add hyperlinks to text for all mentioned functions, classes, and modules
   */
  private addHyperlinks(text: string, analysis: AnalysisResult): string {
    let result = text;

    // Create a map of all identifiers
    const identifiers = new Map<string, string>();

    // Add all functions
    analysis.functions.forEach(func => {
      identifiers.set(func.name, this.createAnchor(func.name));
    });

    // Add all classes
    analysis.classes.forEach(cls => {
      identifiers.set(cls.name, this.createAnchor(cls.name));
    });

    // Add all modules
    analysis.modules.forEach(mod => {
      identifiers.set(mod.name, this.createAnchor(mod.name));
    });

    // Sort by length (longest first) to avoid partial matches
    const sortedIdentifiers = Array.from(identifiers.entries())
      .sort((a, b) => b[0].length - a[0].length);

    // Replace identifiers with links (but not in code blocks or existing links)
    for (const [name, anchor] of sortedIdentifiers) {
      // Match the identifier as a whole word, not inside backticks or brackets
      const regex = new RegExp(`\\b(${this.escapeRegex(name)})\\b(?![^\`]*\`)(?![^\[]*\])`, 'g');
      result = result.replace(regex, `[$1](#${anchor})`);
    }

    return result;
  }

  /**
   * Create type link if type is a known class
   */
  private createTypeLink(type: string, analysis: AnalysisResult): string {
    // Clean up the type (remove array brackets, optional markers, etc.)
    const cleanType = type.replace(/[\[\]?]/g, '').trim();
    
    const cls = analysis.classes.find(c => c.name === cleanType);
    if (cls) {
      return `[${type}](#${this.createAnchor(cleanType)})`;
    }
    
    return `\`${type}\``;
  }

  /**
   * Escape special regex characters
   */
  private escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
}
