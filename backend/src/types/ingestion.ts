export interface ValidationResult {
  valid: boolean;
  supportedFiles: string[];
  unsupportedFiles: string[];
}

export const SUPPORTED_EXTENSIONS = ['.py', '.java', '.js', '.ts', '.jsx', '.tsx', '.cs', '.go'];
