import { ModuleInfo, FunctionInfo, ClassInfo, APIEndpoint } from './parser';

export interface DependencyNode {
  id: string;
  name: string;
  type: 'module' | 'class' | 'function';
}

export interface DependencyEdge {
  from: string;
  to: string;
  type: 'imports' | 'calls' | 'extends' | 'implements';
}

export interface DependencyGraph {
  nodes: DependencyNode[];
  edges: DependencyEdge[];
}

export interface AnalysisResult {
  modules: ModuleInfo[];
  functions: FunctionInfo[];
  classes: ClassInfo[];
  apis: APIEndpoint[];
  dependencies: DependencyGraph;
}

export interface ProgressCallback {
  (phase: string, percentage: number, message: string): void;
}
