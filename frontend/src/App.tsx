import { useState, useEffect } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { UploadComponent } from './components/UploadComponent'
import { DocumentationViewer } from './components/DocumentationViewer'
import { DiagramViewer } from './components/DiagramViewer'
import { TreeView } from './components/TreeView'
import axios from 'axios'

const queryClient = new QueryClient()

interface ProgressState {
  phase: string
  percentage: number
  message: string
}

function App() {
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState<ProgressState | null>(null)
  const [status, setStatus] = useState<string>('uploading')
  const [documentation, setDocumentation] = useState<string>('')
  const [activeTab, setActiveTab] = useState<'docs' | 'diagrams'>('docs')
  const [diagrams, setDiagrams] = useState<{ dataflow: string; architecture: string }>({ dataflow: '', architecture: '' })

  const handleUploadComplete = async (id: string) => {
    setSessionId(id)
    setError(null)
    
    // Start analysis
    try {
      await axios.post(`http://localhost:3000/api/session/${id}/analyze`)
    } catch (error: any) {
      setError(error.response?.data?.error || 'Failed to start analysis')
    }
  }

  const handleError = (errorMsg: string) => {
    setError(errorMsg)
  }

  // Poll for progress
  useEffect(() => {
    if (!sessionId) return

    const interval = setInterval(async () => {
      try {
        const response = await axios.get(`http://localhost:3000/api/session/${sessionId}/progress`)
        setProgress(response.data.progress)
        setStatus(response.data.status)

        // If complete, fetch documentation and diagrams
        if (response.data.status === 'complete') {
          const docResponse = await axios.get(`http://localhost:3000/api/session/${sessionId}/documentation`)
          setDocumentation(docResponse.data.documentation)

          // Fetch diagrams
          try {
            const dataflowRes = await axios.get(`http://localhost:3000/api/session/${sessionId}/diagrams/dataflow`)
            const archRes = await axios.get(`http://localhost:3000/api/session/${sessionId}/diagrams/architecture`)
            setDiagrams({
              dataflow: dataflowRes.data.dot,
              architecture: archRes.data.dot
            })
          } catch (err) {
            console.error('Failed to fetch diagrams:', err)
          }

          clearInterval(interval)
        }
      } catch (error) {
        console.error('Failed to fetch progress:', error)
      }
    }, 1000)

    return () => clearInterval(interval)
  }, [sessionId])

  const [fileStructure, setFileStructure] = useState<any[]>([])

  // Fetch file structure
  useEffect(() => {
    if (!sessionId || status !== 'complete') return

    const fetchStructure = async () => {
      try {
        const response = await axios.get(`http://localhost:3000/api/session/${sessionId}/structure`)
        if (response.data.structure) {
          setFileStructure(response.data.structure)
        }
      } catch (error) {
        console.error('Failed to fetch file structure:', error)
      }
    }

    fetchStructure()
  }, [sessionId, status])

  // Handle navigation from tree view
  const handleTreeNavigation = (path: string) => {
    if (path === 'readme') {
      // Scroll to top of documentation
      setActiveTab('docs');
      setTimeout(() => {
        const docElement = document.querySelector('.prose');
        if (docElement) {
          docElement.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }, 100);
    } else if (path === 'api') {
      // Navigate to API section in documentation
      setActiveTab('docs');
      setTimeout(() => {
        const apiHeading = document.getElementById('api-specification');
        if (apiHeading) {
          apiHeading.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 100);
    } else if (path === 'dataflow' || path === 'architecture') {
      // Switch to diagrams tab
      setActiveTab('diagrams');
    }
  };

  // Build tree structure from documentation and file structure
  const buildTreeStructure = () => {
    const tree: any[] = []

    // Add source files if available
    if (fileStructure.length > 0) {
      tree.push({
        name: 'Source Files',
        type: 'folder' as const,
        children: fileStructure
      })
    }

    // Add documentation
    tree.push({
      name: 'Documentation',
      type: 'folder' as const,
      children: [
        { name: 'README.md', type: 'file' as const, path: 'readme' },
        { name: 'API.md', type: 'file' as const, path: 'api' },
      ]
    })

    // Add diagrams
    tree.push({
      name: 'Diagrams',
      type: 'folder' as const,
      children: [
        { name: 'Data Flow', type: 'file' as const, path: 'dataflow' },
        { name: 'Architecture', type: 'file' as const, path: 'architecture' },
      ]
    })

    return tree
  }

  return (
    <QueryClientProvider client={queryClient}>
      <div className="min-h-screen bg-gray-50">
        <header className="bg-white shadow">
          <div className="max-w-7xl mx-auto py-6 px-4">
            <h1 className="text-3xl font-bold text-gray-900">
              Auto-Documentation Generator
            </h1>
            <p className="mt-2 text-sm text-gray-600">
              Automatically analyze and document your codebase
            </p>
          </div>
        </header>
        <main className="max-w-7xl mx-auto py-6 px-4">
          {error && (
            <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
              {error}
            </div>
          )}

          {!sessionId ? (
            <UploadComponent
              onUploadComplete={handleUploadComplete}
              onError={handleError}
            />
          ) : (
            <div className="space-y-4">
              {/* Progress Indicator */}
              {status !== 'complete' && progress && (
                <div className="bg-white rounded-lg shadow p-6">
                  <h2 className="text-xl font-bold mb-4">Analyzing Codebase...</h2>
                  <div className="mb-2">
                    <div className="flex justify-between text-sm text-gray-600 mb-1">
                      <span>{progress.message}</span>
                      <span>{progress.percentage}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${progress.percentage}%` }}
                      ></div>
                    </div>
                  </div>
                  <p className="text-sm text-gray-500 mt-2">
                    Phase: {progress.phase}
                  </p>
                </div>
              )}

              {/* Main Content */}
              {status === 'complete' && documentation && (
                <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
                  {/* Sidebar with Tree View */}
                  <div className="lg:col-span-1">
                    <TreeView data={buildTreeStructure()} onFileClick={handleTreeNavigation} />
                    <button
                      onClick={() => {
                        setSessionId(null)
                        setDocumentation('')
                        setProgress(null)
                      }}
                      className="mt-4 w-full bg-blue-600 text-white py-2 px-4 rounded hover:bg-blue-700"
                    >
                      New Analysis
                    </button>
                  </div>
                  {/* Main Content Area */}
                  <div className="lg:col-span-3">
                    {/* Tabs */}
                    <div className="mb-4 border-b border-gray-200">
                      <nav className="-mb-px flex space-x-8">
                        <button
                          onClick={() => setActiveTab('docs')}
                          className={`${
                            activeTab === 'docs'
                              ? 'border-blue-500 text-blue-600'
                              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                          } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm`}
                        >
                          📄 Documentation
                        </button>
                        <button
                          onClick={() => setActiveTab('diagrams')}
                          className={`${
                            activeTab === 'diagrams'
                              ? 'border-blue-500 text-blue-600'
                              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                          } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm`}
                        >
                          📊 Diagrams
                        </button>
                      </nav>
                    </div>

                    {/* Content */}
                    {activeTab === 'docs' && (
                      <DocumentationViewer content={documentation} />
                    )}

                    {activeTab === 'diagrams' && (
                      <div className="space-y-4">
                        <DiagramViewer
                          dotCode={diagrams.dataflow}
                          title="Data Flow Diagram"
                        />
                        <DiagramViewer
                          dotCode={diagrams.architecture}
                          title="Architecture Diagram"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </QueryClientProvider>
  )
}

export default App
