import * as fs from 'fs/promises';
import * as path from 'path';
import { AnalysisResult } from '../types/analysis';

export class DiagramGenerator {
  /**
   * Generate data-flow diagram in DOT format
   */
  async generateDataFlowDiagram(
    analysis: AnalysisResult,
    outputPath: string
  ): Promise<string> {
    const dot = this.createDataFlowDOT(analysis);
    await fs.writeFile(outputPath, dot, 'utf-8');
    return outputPath;
  }

  /**
   * Generate architecture diagram in DOT format
   */
  async generateArchitectureDiagram(
    analysis: AnalysisResult,
    outputPath: string
  ): Promise<string> {
    const dot = this.createArchitectureDOT(analysis);
    await fs.writeFile(outputPath, dot, 'utf-8');
    return outputPath;
  }

  /**
   * Create DOT format for data-flow diagram with detailed components
   */
  private createDataFlowDOT(analysis: AnalysisResult): string {
    const lines: string[] = [];

    lines.push('digraph DataFlow {');
    lines.push('  rankdir=LR;');
    lines.push('  node [shape=box, style="rounded,filled"];');
    lines.push('  edge [fontsize=10];');
    lines.push('');

    // Add external services node
    lines.push('  // External Services');
    lines.push('  external [label="External\\nServices", shape=cylinder, fillcolor=lightyellow];');
    lines.push('');

    // Add modules with more detail
    lines.push('  // Modules');
    const moduleNodes = new Set<string>();
    for (const module of analysis.modules) {
      const nodeId = this.sanitizeId(module.name);
      moduleNodes.add(nodeId);
      
      const funcCount = analysis.functions.filter(f => f.moduleId === module.id).length;
      const classCount = analysis.classes.filter(c => c.moduleId === module.id).length;
      
      let label = module.name;
      if (funcCount > 0 || classCount > 0) {
        label += `\\n(${funcCount}f, ${classCount}c)`;
      }
      
      const color = this.getColorForLanguage(module.language);
      lines.push(`  ${nodeId} [label="${label}", fillcolor=${color}];`);
    }

    lines.push('');

    // Add class nodes for important classes
    lines.push('  // Key Classes');
    const importantClasses = analysis.classes.filter(c => 
      c.name.includes('Service') || 
      c.name.includes('Controller') || 
      c.name.includes('Repository') ||
      c.name.includes('Model')
    );

    for (const cls of importantClasses.slice(0, 10)) {
      const nodeId = this.sanitizeId(`class_${cls.name}`);
      const module = analysis.modules.find(m => m.id === cls.moduleId);
      if (module) {
        lines.push(`  ${nodeId} [label="${cls.name}", shape=component, fillcolor=lightgreen];`);
        lines.push(`  ${this.sanitizeId(module.name)} -> ${nodeId} [style=dotted, color=gray];`);
      }
    }

    lines.push('');

    // Add data flow edges based on imports
    lines.push('  // Import Dependencies');
    const addedEdges = new Set<string>();
    
    for (const module of analysis.modules) {
      const fromId = this.sanitizeId(module.name);
      
      for (const imp of module.imports) {
        // Check if it's an external dependency
        if (!imp.module.startsWith('.') && !imp.module.startsWith('/')) {
          const edgeKey = `${fromId}_external`;
          if (!addedEdges.has(edgeKey)) {
            lines.push(`  ${fromId} -> external [label="${imp.module}", color=orange];`);
            addedEdges.add(edgeKey);
          }
          continue;
        }
        
        // Find target module
        const targetModule = analysis.modules.find(m => 
          m.name === imp.module || m.path.includes(imp.module)
        );
        
        if (targetModule) {
          const toId = this.sanitizeId(targetModule.name);
          if (moduleNodes.has(toId) && fromId !== toId) {
            const edgeKey = `${fromId}_${toId}`;
            if (!addedEdges.has(edgeKey)) {
              const label = imp.items.length > 0 ? imp.items.slice(0, 2).join(', ') : '';
              lines.push(`  ${fromId} -> ${toId} [label="${label}"];`);
              addedEdges.add(edgeKey);
            }
          }
        }
      }
    }

    lines.push('');

    // Add function call flows
    lines.push('  // Function Call Flows');
    for (const func of analysis.functions) {
      if (func.dependencies && func.dependencies.internal.length > 0) {
        const funcModule = analysis.modules.find(m => m.id === func.moduleId);
        if (funcModule) {
          const fromId = this.sanitizeId(funcModule.name);
          
          for (const dep of func.dependencies.internal) {
            const depFunc = analysis.functions.find(f => f.name === dep);
            if (depFunc) {
              const depModule = analysis.modules.find(m => m.id === depFunc.moduleId);
              if (depModule && depModule.id !== funcModule.id) {
                const toId = this.sanitizeId(depModule.name);
                const edgeKey = `${fromId}_${toId}_call`;
                if (!addedEdges.has(edgeKey)) {
                  lines.push(`  ${fromId} -> ${toId} [style=dashed, color=blue, label="calls"];`);
                  addedEdges.add(edgeKey);
                }
              }
            }
          }
        }
      }
    }

    lines.push('}');
    return lines.join('\n');
  }

  /**
   * Create DOT format for architecture diagram with detailed components
   */
  private createArchitectureDOT(analysis: AnalysisResult): string {
    const lines: string[] = [];

    lines.push('digraph Architecture {');
    lines.push('  rankdir=TB;');
    lines.push('  node [shape=component, style=filled];');
    lines.push('  compound=true;');
    lines.push('  edge [fontsize=10];');
    lines.push('');

    // Add client/external layer
    lines.push('  // Client Layer');
    lines.push('  client [label="Client\\nApplications", shape=box3d, fillcolor=lightcyan];');
    lines.push('');

    // Group modules by directory/layer
    const layers = this.groupModulesByLayer(analysis.modules);

    let clusterIndex = 0;
    const layerRepresentatives: Record<string, string> = {};

    for (const [layerName, modules] of Object.entries(layers)) {
      lines.push(`  subgraph cluster_${clusterIndex} {`);
      lines.push(`    label="${layerName}";`);
      lines.push('    style=filled;');
      lines.push('    fillcolor=lightgray;');
      lines.push('    fontsize=14;');
      lines.push('    fontname="Arial Bold";');
      lines.push('');

      // Add modules
      for (const module of modules) {
        const nodeId = this.sanitizeId(module.name);
        const color = this.getColorForLanguage(module.language);
        const funcCount = analysis.functions.filter(f => f.moduleId === module.id).length;
        const classCount = analysis.classes.filter(c => c.moduleId === module.id).length;
        
        let label = module.name;
        if (funcCount + classCount > 0) {
          label += `\\n[${funcCount}f ${classCount}c]`;
        }
        
        lines.push(`    ${nodeId} [label="${label}", fillcolor=${color}];`);
        
        // Store first module as layer representative
        if (!layerRepresentatives[layerName]) {
          layerRepresentatives[layerName] = nodeId;
        }
      }

      // Add key classes within this layer
      const layerClasses = analysis.classes.filter(c => {
        const module = analysis.modules.find(m => m.id === c.moduleId);
        return module && modules.includes(module);
      });

      for (const cls of layerClasses.slice(0, 5)) {
        const nodeId = this.sanitizeId(`class_${cls.name}`);
        lines.push(`    ${nodeId} [label="${cls.name}", shape=box, fillcolor=lightgreen];`);
        
        // Connect to module
        const module = analysis.modules.find(m => m.id === cls.moduleId);
        if (module) {
          const moduleId = this.sanitizeId(module.name);
          lines.push(`    ${moduleId} -> ${nodeId} [style=dotted, arrowhead=none];`);
        }
      }

      lines.push('  }');
      lines.push('');
      clusterIndex++;
    }

    // Add database/external services
    lines.push('  // External Systems');
    lines.push('  database [label="Database", shape=cylinder, fillcolor=lightyellow];');
    lines.push('  external_api [label="External\\nAPIs", shape=cylinder, fillcolor=lightyellow];');
    lines.push('');

    // Connect client to API layer
    if (layerRepresentatives['API Layer']) {
      lines.push(`  client -> ${layerRepresentatives['API Layer']} [label="HTTP", color=blue, penwidth=2];`);
    }

    // Connect layers
    const layerOrder = ['API Layer', 'Service Layer', 'Data Layer'];
    for (let i = 0; i < layerOrder.length - 1; i++) {
      const from = layerRepresentatives[layerOrder[i]];
      const to = layerRepresentatives[layerOrder[i + 1]];
      if (from && to) {
        lines.push(`  ${from} -> ${to} [label="uses", color=darkgreen, penwidth=2];`);
      }
    }

    // Connect data layer to database
    if (layerRepresentatives['Data Layer']) {
      lines.push(`  ${layerRepresentatives['Data Layer']} -> database [label="queries", color=red];`);
    }

    // Connect to external APIs if there are external dependencies
    const hasExternalDeps = analysis.modules.some(m => 
      m.imports.some(imp => !imp.module.startsWith('.') && !imp.module.startsWith('/'))
    );
    
    if (hasExternalDeps && layerRepresentatives['Service Layer']) {
      lines.push(`  ${layerRepresentatives['Service Layer']} -> external_api [label="calls", color=orange];`);
    }

    lines.push('');

    // Add class hierarchy relationships
    lines.push('  // Class Inheritance');
    for (const cls of analysis.classes) {
      if (cls.extends) {
        const parentClass = analysis.classes.find(c => c.name === cls.extends);
        if (parentClass) {
          const fromId = this.sanitizeId(`class_${cls.name}`);
          const toId = this.sanitizeId(`class_${parentClass.name}`);
          lines.push(`  ${fromId} -> ${toId} [label="extends", style=dashed, color=purple];`);
        }
      }
    }

    lines.push('}');
    return lines.join('\n');
  }

  /**
   * Group modules by layer/directory
   */
  private groupModulesByLayer(modules: any[]): Record<string, any[]> {
    const layers: Record<string, any[]> = {};

    for (const module of modules) {
      const parts = module.path.split(/[/\\]/);
      let layer = 'Core';

      // Detect common layer patterns
      if (parts.some((p: string) => p.includes('controller') || p.includes('api'))) {
        layer = 'API Layer';
      } else if (parts.some((p: string) => p.includes('service') || p.includes('business'))) {
        layer = 'Service Layer';
      } else if (parts.some((p: string) => p.includes('model') || p.includes('entity'))) {
        layer = 'Data Layer';
      } else if (parts.some((p: string) => p.includes('util') || p.includes('helper'))) {
        layer = 'Utilities';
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
   * Sanitize ID for DOT format
   */
  private sanitizeId(id: string): string {
    return id.replace(/[^a-zA-Z0-9_]/g, '_');
  }

  /**
   * Get color based on language
   */
  private getColorForLanguage(language: string): string {
    const colors: Record<string, string> = {
      python: 'lightblue',
      javascript: 'lightyellow',
      typescript: 'lightcyan',
      java: 'lightcoral',
      csharp: 'lightgreen',
      go: 'lightpink'
    };
    return colors[language.toLowerCase()] || 'white';
  }
}
