import { PlanNode } from './types';

function getReactCode(): string {
  return `
        const { useState, useMemo, useEffect } = React;

        const StatusBadge = ({ status, counts }) => {
            if (counts && (counts.add > 0 || counts.delete > 0 || counts.change > 0 || counts.replace > 0)) {
              return (
                <div className="flex gap-1 items-center">
                  {counts.replace > 0 && (
                    <span className="text-[10px] px-1 py-0.5 rounded font-bold bg-orange-600 text-white">
                      !{counts.replace}
                    </span>
                  )}
                  {counts.add > 0 && (
                    <span className="text-[10px] px-1 py-0.5 rounded font-bold bg-teal-500 text-white">
                      +{counts.add}
                    </span>
                  )}
                  {counts.delete > 0 && (
                    <span className="text-[10px] px-1 py-0.5 rounded font-bold bg-red-500 text-white">
                      -{counts.delete}
                    </span>
                  )}
                  {counts.change > 0 && (
                    <span className="text-[10px] px-1 py-0.5 rounded font-bold bg-yellow-500 text-slate-900">
                      ~{counts.change}
                    </span>
                  )}
                </div>
              );
            }

            const colors = {
                replace: 'bg-orange-600 text-white',
                add: 'bg-teal-500 text-white',
                delete: 'bg-red-500 text-white',
                change: 'bg-yellow-500 text-slate-900',
                retained: 'bg-blue-500 text-white',
                noop: 'bg-emerald-600 text-white',
                ignore: 'bg-slate-500 text-white'
            };
            return (
                <span className={\`text-[10px] px-1.5 py-0.5 rounded font-bold uppercase \${colors[status] || 'bg-slate-600'}\`}>
                    {status}
                </span>
            );
        };

        const TreeNode = ({ node, depth = 0, onSelect, selectedNode, expansionToggle, filterText }) => {
            const [localIsOpen, setLocalIsOpen] = React.useState(depth < 2);
            const hasChildren = Object.keys(node.children).length > 0;
            const isSelected = selectedNode?.fullName === node.fullName;

            // Effect to handle global expand/collapse
            React.useEffect(() => {
                if (expansionToggle > 0) setLocalIsOpen(true);
                else if (expansionToggle < 0) setLocalIsOpen(false);
            }, [expansionToggle]);

            // Auto-expand if filtering is active and this node or descendants match
            const isOpen = filterText ? true : localIsOpen;

            const toggle = (e) => {
                e.stopPropagation();
                setLocalIsOpen(!isOpen);
            };

            return (
                <div className="select-none">
                    <div
                        className={\`flex items-center py-1 px-2 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer group rounded-md \${isSelected ? 'bg-slate-200 dark:bg-slate-700 ring-1 ring-slate-300 dark:ring-slate-500' : ''}\`}
                        onClick={() => onSelect(node)}
                    >
                        <div style={{ width: \`\${depth * 16}px\` }} />

                        <div className="w-4 h-4 mr-1 flex items-center justify-center text-slate-500 dark:text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200" onClick={hasChildren ? toggle : undefined}>
                            {hasChildren ? (isOpen ? '▼' : '▶') : '•'}
                        </div>

                        <div className="flex-grow flex items-center gap-2 overflow-hidden">
                            <span className="truncate text-sm font-medium" title={node.name}>{node.name}</span>
                            <StatusBadge
                                status={node.status}
                                counts={hasChildren ? node.actionCounts : null}
                            />
                            {!isOpen && node.changeCount > 0 && (
                                <span className="text-[10px] text-slate-500 dark:text-slate-400 italic">
                                    ({node.changeCount} changes)
                                </span>
                            )}
                        </div>
                    </div>

                    {isOpen && hasChildren && (
                        <div>
                            {Object.values(node.children)
                              .sort((a, b) => a.name.localeCompare(b.name))
                              .map(child => (
                                <TreeNode
                                    key={child.fullName}
                                    node={child}
                                    depth={depth + 1}
                                    onSelect={onSelect}
                                    selectedNode={selectedNode}
                                    expansionToggle={expansionToggle}
                                    filterText={filterText}
                                />
                            ))}
                        </div>
                    )}
                </div>
            );
        };

        const DiffViewer = ({ resource }) => {
            if (!resource) return null;

            const { before, after, after_unknown } = resource.change;

            const renderDiff = () => {
                const lines = [];
                const allKeys = new Set([
                    ...Object.keys(before || {}),
                    ...Object.keys(after || {}),
                    ...Object.keys(after_unknown || {})
                ]);

                Array.from(allKeys).sort().forEach(key => {
                    const b = before ? before[key] : undefined;
                    const a = after ? after[key] : undefined;
                    const unknown = after_unknown ? after_unknown[key] : false;

                    const bStr = JSON.stringify(b, null, 2);
                    const aStr = unknown ? '(known after apply)' : JSON.stringify(a, null, 2);

                    if (b === a && !unknown) {
                        lines.push({ type: 'noop', key, value: aStr });
                    } else if (b !== undefined && (a === undefined && !unknown)) {
                        lines.push({ type: 'delete', key, value: bStr });
                    } else if (b === undefined && (a !== undefined || unknown)) {
                        lines.push({ type: 'add', key, value: aStr });
                    } else {
                        lines.push({ type: 'change', key, old: bStr, new: aStr });
                    }
                });

                return lines.map((line, i) => {
                    if (line.type === 'noop') {
                        return <div key={i} className="text-slate-500 dark:text-slate-500 py-0.5 whitespace-pre">  {line.key}: {line.value}</div>;
                    }
                    if (line.type === 'delete') {
                        return <div key={i} className="bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 py-0.5 whitespace-pre">- {line.key}: {line.value}</div>;
                    }
                    if (line.type === 'add') {
                        return <div key={i} className="bg-teal-50 dark:bg-teal-900/30 text-teal-600 dark:text-teal-400 py-0.5 whitespace-pre">+ {line.key}: {line.value}</div>;
                    }
                    return (
                        <div key={i} className="bg-yellow-50 dark:bg-yellow-900/20 py-0.5 border-l-2 border-yellow-600 pl-1">
                            <div className="text-red-500 dark:text-red-400/80 strike-through line-through truncate text-xs whitespace-pre">~ {line.key} (old): {line.old}</div>
                            <div className="text-yellow-700 dark:text-yellow-400 whitespace-pre">~ {line.key} (new): {line.new}</div>
                        </div>
                    );
                });
            };

            return (
                <div className="mono text-xs overflow-x-auto p-4 bg-white dark:bg-slate-900/50 rounded-lg border border-slate-200 dark:border-slate-700 custom-scrollbar">
                    {renderDiff()}
                </div>
            );
        };

        const filterTree = (node, text) => {
            if (!text) return node;
            const lowerText = text.toLowerCase();
            const matchesSelf = node.name.toLowerCase().includes(lowerText) || (node.fullName && node.fullName.toLowerCase().includes(lowerText));

            const matchingChildren = {};
            Object.entries(node.children).forEach(([key, child]) => {
                const filteredChild = filterTree(child, text);
                if (filteredChild) matchingChildren[key] = filteredChild;
            });

            if (matchesSelf || Object.keys(matchingChildren).length > 0) {
                return { ...node, children: matchingChildren };
            }
            return null;
        };

        const App = () => {
            const [selectedNode, setSelectedNode] = useState(null);
            const [sidebarWidth, setSidebarWidth] = useState(350);
            const [filterText, setFilterText] = useState('');
            const [expansionToggle, setExpansionToggle] = useState(0);
            const [theme, setTheme] = useState('dark');
            const data = window.PLAN_DATA;

            const filteredData = useMemo(() => filterTree(data, filterText), [data, filterText]);

            useEffect(() => {
                if (theme === 'dark') {
                    document.documentElement.classList.add('dark');
                } else {
                    document.documentElement.classList.remove('dark');
                }
            }, [theme]);

            const handleMouseDown = (e) => {
                e.preventDefault();
                document.body.style.cursor = 'col-resize';

                const onMouseMove = (moveEvent) => {
                    const newWidth = Math.min(Math.max(moveEvent.clientX, 250), 800);
                    setSidebarWidth(newWidth);
                };

                const onMouseUp = () => {
                    document.removeEventListener('mousemove', onMouseMove);
                    document.removeEventListener('mouseup', onMouseUp);
                    document.body.style.cursor = 'default';
                };

                document.addEventListener('mousemove', onMouseMove);
                document.addEventListener('mouseup', onMouseUp);
            };

            return (
                <div className="flex flex-col h-full bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-200">
                    <header className="flex items-center justify-between px-6 py-4 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 shadow-sm dark:shadow-xl z-10">
                        <div className="flex items-center gap-3">
                            <div className="w-8 h-8 bg-teal-500 rounded flex items-center justify-center font-bold text-white dark:text-slate-900">TF</div>
                            <h1 className="text-lg font-semibold tracking-tight">OpenTofu/Terraform Plan Viewer</h1>
                        </div>
                        <div className="flex items-center gap-6">
                            <button
                                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                                className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 transition-colors"
                                title={\`Switch to \${theme === 'dark' ? 'light' : 'dark'} mode\`}
                            >
                                {theme === 'dark' ? '☀️' : '🌙'}
                            </button>
                            <div className="text-slate-500 dark:text-slate-400 text-xs font-medium">
                                {data.changeCount} Resource Changes
                            </div>
                        </div>
                    </header>

                    <div className="flex flex-grow overflow-hidden">
                        {/* Sidebar: Tree View */}
                        <aside
                            className="flex flex-col border-r border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/40 shrink-0"
                            style={{ width: sidebarWidth }}
                        >
                            <div className="px-3 py-2 flex items-center justify-between border-b border-slate-200 dark:border-slate-700/50">
                                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                                    Resource Tree
                                </span>
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => setExpansionToggle(prev => Math.max(1, prev + 1))}
                                        className="text-[10px] font-bold text-slate-500 dark:text-slate-400 hover:text-teal-600 dark:hover:text-teal-400 uppercase tracking-tighter"
                                        title="Expand All"
                                    >
                                        [+] Expand
                                    </button>
                                    <button
                                        onClick={() => setExpansionToggle(prev => Math.min(-1, prev - 1))}
                                        className="text-[10px] font-bold text-slate-500 dark:text-slate-400 hover:text-teal-600 dark:hover:text-teal-400 uppercase tracking-tighter"
                                        title="Collapse All"
                                    >
                                        [-] Collapse
                                    </button>
                                </div>
                            </div>
                            <div className="p-2 border-b border-slate-200 dark:border-slate-700/50">
                                <div className="relative">
                                    <input
                                        type="text"
                                        placeholder="Filter resources..."
                                        className="w-full bg-slate-100 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded px-2 py-1 text-xs focus:ring-1 focus:ring-teal-500 outline-none text-slate-900 dark:text-slate-200 pr-6"
                                        value={filterText}
                                        onChange={(e) => setFilterText(e.target.value)}
                                    />
                                    {filterText && (
                                        <button
                                            onClick={() => setFilterText('')}
                                            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                                        >
                                            ×
                                        </button>
                                    )}
                                </div>
                            </div>
                            <div className="flex-grow overflow-y-auto p-3 custom-scrollbar">
                                {filteredData ? (
                                    <TreeNode
                                        node={filteredData}
                                        onSelect={setSelectedNode}
                                        selectedNode={selectedNode}
                                        expansionToggle={expansionToggle}
                                        filterText={filterText}
                                    />
                                ) : (
                                    <div className="text-xs text-slate-400 dark:text-slate-500 italic p-4 text-center">
                                        No resources matching "{filterText}"
                                    </div>
                                )}
                            </div>
                        </aside>

                        {/* Draggable Divider */}
                        <div
                            className="w-1 bg-slate-200 dark:bg-slate-800 hover:bg-teal-500 cursor-col-resize self-stretch transition-colors z-20"
                            onMouseDown={handleMouseDown}
                        />

                        {/* Main Detail Panel */}
                        <main className="flex-grow flex flex-col bg-slate-50 dark:bg-slate-900 overflow-hidden">
                            {selectedNode && selectedNode.resource ? (
                                <div className="flex flex-col h-full overflow-hidden">
                                    <div className="p-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/20">
                                        <div className="flex items-center gap-3 mb-2">
                                            <StatusBadge status={selectedNode.status} />
                                            <h2 className="text-xl font-bold mono truncate text-teal-600 dark:text-teal-400" title={selectedNode.resource.address}>
                                                {selectedNode.resource.name}
                                            </h2>
                                        </div>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mono break-all">
                                            {selectedNode.resource.address}
                                        </p>
                                    </div>
                                    <div className="flex-grow p-6 overflow-y-auto custom-scrollbar">
                                        <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-4 flex items-center gap-2">
                                            Attribute Changes
                                        </h3>
                                        <DiffViewer resource={selectedNode.resource} />
                                    </div>
                                </div>
                            ) : (
                                <div className="flex flex-col items-center justify-center h-full text-slate-400 dark:text-slate-500 gap-4 opacity-50">
                                    <div className="text-6xl">🔍</div>
                                    <div className="text-sm">Select a resource in the tree to view its details</div>
                                </div>
                            )}
                        </main>
                    </div>
                </div>
            );
        };

        const root = ReactDOM.createRoot(document.getElementById('root'));
        root.render(<App />);
  `;
}

export function generateHTML(data: PlanNode): string {
  const jsonString = JSON.stringify(data).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>OpenTofu/Terraform Plan Viewer</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <script>
        tailwind.config = {
            darkMode: 'class'
        }
    </script>
    <script src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
    <script src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
    <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono&display=swap');
        body { font-family: 'Inter', sans-serif; }
        .mono { font-family: 'JetBrains Mono', monospace; }
        .custom-scrollbar::-webkit-scrollbar { width: 8px; height: 8px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #94a3b8; border-radius: 4px; }
        .dark .custom-scrollbar::-webkit-scrollbar-thumb { background: #475569; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #64748b; }
    </style>
</head>
<body class="bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-200 overflow-hidden">
    <div id="root" class="h-screen w-screen"></div>

    <script>
        window.PLAN_DATA = ${jsonString};
    </script>

    <script type="text/babel">
${getReactCode()}
    </script>
</body>
</html>`;
}
