export interface ProgressState {
  phase: 'ingestion' | 'parsing' | 'analysis' | 'generation' | 'complete';
  percentage: number;
  currentFile?: string;
  message: string;
}

export interface ArtifactPaths {
  documentation: string[];
  diagrams: {
    dataflow: { svg: string; dot: string };
    architecture: { svg: string; dot: string };
  };
  specifications: string[];
}

export interface Session {
  id: string;
  createdAt: Date;
  workingDirectory: string;
  status: 'uploading' | 'analyzing' | 'complete' | 'error';
  progress: ProgressState;
  artifacts: ArtifactPaths;
}

export interface SessionMetadata {
  id: string;
  createdAt: string;
  workingDirectory: string;
  status: 'uploading' | 'analyzing' | 'complete' | 'error';
  progress: ProgressState;
  artifacts: ArtifactPaths;
}
