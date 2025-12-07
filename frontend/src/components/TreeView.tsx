import { useState } from 'react';

interface TreeNode {
  name: string;
  type: 'folder' | 'file';
  children?: TreeNode[];
  path?: string;
}

interface TreeViewProps {
  data: TreeNode[];
  onFileClick?: (path: string) => void;
}

function TreeNodeComponent({ node, level = 0, onFileClick }: { node: TreeNode; level?: number; onFileClick?: (path: string) => void }) {
  const [isExpanded, setIsExpanded] = useState(level < 2);

  const handleClick = () => {
    if (node.type === 'folder') {
      setIsExpanded(!isExpanded);
    } else if (node.path && onFileClick) {
      onFileClick(node.path);
    }
  };

  return (
    <div>
      <div
        className={`flex items-center py-1 px-2 hover:bg-gray-100 cursor-pointer rounded ${
          level === 0 ? 'font-semibold' : ''
        }`}
        style={{ paddingLeft: `${level * 20 + 8}px` }}
        onClick={handleClick}
      >
        {node.type === 'folder' && (
          <span className="mr-2 text-gray-500">
            {isExpanded ? '📂' : '📁'}
          </span>
        )}
        {node.type === 'file' && (
          <span className="mr-2 text-gray-500">📄</span>
        )}
        <span className="text-sm">{node.name}</span>
      </div>
      {node.type === 'folder' && isExpanded && node.children && (
        <div>
          {node.children.map((child, index) => (
            <TreeNodeComponent
              key={index}
              node={child}
              level={level + 1}
              onFileClick={onFileClick}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function TreeView({ data, onFileClick }: TreeViewProps) {
  return (
    <div className="bg-white rounded-lg shadow p-4">
      <h3 className="text-lg font-bold mb-3">Project Structure</h3>
      <div className="max-h-96 overflow-y-auto">
        {data.map((node, index) => (
          <TreeNodeComponent key={index} node={node} onFileClick={onFileClick} />
        ))}
      </div>
    </div>
  );
}
