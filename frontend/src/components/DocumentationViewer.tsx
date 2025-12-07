import ReactMarkdown from 'react-markdown';
import { useState, useMemo } from 'react';
import { SearchBar } from './SearchBar';

interface DocumentationViewerProps {
  content: string;
  onNavigate?: (anchor: string) => void;
}

export function DocumentationViewer({ content, onNavigate }: DocumentationViewerProps) {
  const [searchQuery, setSearchQuery] = useState('');

  // Extract component index from content
  const componentIndex = useMemo(() => {
    const components: Array<{ name: string; type: 'function' | 'class'; anchor: string; context: string }> = [];
    const lines = content.split('\n');
    
    let currentComponent: { name: string; type: 'function' | 'class'; anchor: string; context: string } | null = null;
    let contextLines: string[] = [];
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      // Detect component headers (### ComponentName)
      if (line.startsWith('### ')) {
        // Save previous component
        if (currentComponent) {
          currentComponent.context = contextLines.join(' ').substring(0, 200);
          components.push(currentComponent);
        }
        
        const name = line.replace('### ', '').trim();
        const nextLine = lines[i + 1] || '';
        
        // Check if next line has anchor
        const anchorMatch = nextLine.match(/<a id="([^"]+)"><\/a>/);
        if (anchorMatch) {
          currentComponent = {
            name,
            type: name.match(/^[A-Z]/) ? 'class' : 'function',
            anchor: anchorMatch[1],
            context: ''
          };
          contextLines = [];
        }
      } else if (currentComponent && line.trim()) {
        // Collect context lines (summary, description)
        contextLines.push(line);
      }
    }
    
    // Save last component
    if (currentComponent) {
      currentComponent.context = contextLines.join(' ').substring(0, 200);
      components.push(currentComponent);
    }
    
    return components;
  }, [content]);

  // Process content - no need to add hyperlinks as they're already in the markdown
  const processedContent = useMemo(() => {
    let processed = content;

    // Highlight search results
    if (searchQuery) {
      const regex = new RegExp(`(${searchQuery})`, 'gi');
      processed = processed.replace(regex, '**$1**');
    }

    return processed;
  }, [content, searchQuery]);

  // Filter content based on search with component-aware results
  const filteredContent = useMemo(() => {
    if (!searchQuery) return processedContent;

    // Search in component index
    const matchingComponents = componentIndex.filter(comp => 
      comp.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      comp.context.toLowerCase().includes(searchQuery.toLowerCase())
    );

    if (matchingComponents.length === 0) {
      return `# No Results\n\nNo matches found for "${searchQuery}"\n\nTry searching for:\n- Function names\n- Class names\n- Keywords in component descriptions`;
    }

    // Build search results with component links
    const filtered: string[] = [];
    filtered.push(`# Search Results for "${searchQuery}"`);
    filtered.push('');
    filtered.push(`Found **${matchingComponents.length}** matching component(s):`);
    filtered.push('');

    matchingComponents.forEach((comp, index) => {
      filtered.push(`### ${index + 1}. [${comp.name}](#${comp.anchor}) (${comp.type})`);
      filtered.push('');
      
      // Highlight matching text in context
      let highlightedContext = comp.context;
      const regex = new RegExp(`(${searchQuery})`, 'gi');
      highlightedContext = highlightedContext.replace(regex, '**$1**');
      
      filtered.push(highlightedContext);
      filtered.push('');
      filtered.push(`[→ View full details](#${comp.anchor})`);
      filtered.push('');
      filtered.push('---');
      filtered.push('');
    });

    return filtered.join('\n');
  }, [processedContent, searchQuery, componentIndex]);

  return (
    <div className="bg-white rounded-lg shadow">
      {/* Search Bar */}
      <div className="p-4 border-b border-gray-200">
        <SearchBar
          onSearch={setSearchQuery}
          placeholder="Search functions, classes, modules..."
        />
        {searchQuery && (
          <div className="mt-2 flex items-center justify-between">
            <p className="text-sm text-gray-600">
              Searching for: <span className="font-semibold">"{searchQuery}"</span>
            </p>
            <button
              onClick={() => setSearchQuery('')}
              className="text-sm text-blue-600 hover:text-blue-800"
            >
              Clear search
            </button>
          </div>
        )}
      </div>

      {/* Documentation Content */}
      <div className="p-6 prose prose-blue max-w-none">
        <ReactMarkdown
          components={{
            // Custom heading renderer with anchors
            h1: ({ children, ...props }) => (
              <h1 id={String(children).toLowerCase().replace(/\s+/g, '-')} {...props}>
                {children}
              </h1>
            ),
            h2: ({ children, ...props }) => (
              <h2 id={String(children).toLowerCase().replace(/\s+/g, '-')} {...props}>
                {children}
              </h2>
            ),
            h3: ({ children, ...props }) => (
              <h3 id={String(children).toLowerCase().replace(/\s+/g, '-')} {...props}>
                {children}
              </h3>
            ),
            // Custom link renderer with enhanced navigation
            a: ({ href, children, ...props }) => (
              <a
                href={href}
                onClick={(e) => {
                  if (href?.startsWith('#')) {
                    e.preventDefault();
                    const targetId = href.slice(1);
                    const targetElement = document.getElementById(targetId);
                    
                    if (targetElement) {
                      // Smooth scroll to target
                      targetElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      
                      // Add highlight effect
                      targetElement.classList.add('bg-yellow-100');
                      setTimeout(() => {
                        targetElement.classList.remove('bg-yellow-100');
                      }, 2000);
                      
                      // Call onNavigate callback if provided
                      if (onNavigate) {
                        onNavigate(targetId);
                      }
                    }
                  }
                }}
                className="text-blue-600 hover:text-blue-800 hover:underline cursor-pointer transition-colors"
                {...props}
              >
                {children}
              </a>
            ),
            // Custom code block renderer
            code: ({ inline, className, children, ...props }: any) => {
              if (inline) {
                return (
                  <code className="bg-gray-100 text-red-600 px-1 py-0.5 rounded text-sm font-mono" {...props}>
                    {children}
                  </code>
                );
              }
              return (
                <code className={`${className} block bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto`} {...props}>
                  {children}
                </code>
              );
            },
            // Custom table renderer
            table: ({ children, ...props }) => (
              <div className="overflow-x-auto my-4">
                <table className="min-w-full divide-y divide-gray-200 border border-gray-300" {...props}>
                  {children}
                </table>
              </div>
            ),
            th: ({ children, ...props }) => (
              <th className="px-4 py-2 bg-gray-100 text-left text-sm font-semibold text-gray-700" {...props}>
                {children}
              </th>
            ),
            td: ({ children, ...props }) => (
              <td className="px-4 py-2 border-t border-gray-200 text-sm" {...props}>
                {children}
              </td>
            ),
          }}
        >
          {filteredContent}
        </ReactMarkdown>
      </div>
    </div>
  );
}
