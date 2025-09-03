class GraphTreeVisualizer {
    constructor() {
        this.mode = 'graph'; // 'graph' 또는 'tree'
        this.isDirected = false;
        this.isWeighted = false;
        
        this.nodes = new Map(); // id -> {id, x, y, value, element}
        this.edges = new Map(); // id -> {id, source, target, weight, element}
        this.nodeIdCounter = 1;
        this.edgeIdCounter = 1;
        
        this.selectedNodes = new Set();
        this.selectedEdges = new Set();
        this.draggedNode = null;
        this.dragOffset = { x: 0, y: 0 };
        
        this.treeRoot = null;
        this.algorithmRunning = false;
        this.animationSpeed = 500;
        
        this.currentTool = null; // 현재 선택된 도구
        this.firstSelectedNode = null; // 간선 추가용 첫 번째 선택 노드
        
        this.initializeElements();
        this.bindEvents();
        this.updateUI();
    }
    
    // SVG 좌표 변환 함수
    getSVGPoint(e) {
        const pt = this.canvas.createSVGPoint();
        pt.x = e.clientX;
        pt.y = e.clientY;
        
        // 현재 변환 매트릭스의 역변환을 적용하여 SVG 좌표계로 변환
        const svgPoint = pt.matrixTransform(this.canvas.getScreenCTM().inverse());
        return svgPoint;
    }
    
    initializeElements() {
        // DOM 요소 참조
        this.canvas = document.getElementById('canvas');
        this.nodesGroup = document.getElementById('nodes');
        this.edgesGroup = document.getElementById('edges');
        
        // 버튼 및 컨트롤 요소들
        this.graphModeBtn = document.getElementById('graph-mode');
        this.treeModeBtn = document.getElementById('tree-mode');
        this.addNodeBtn = document.getElementById('add-node-btn');
        this.addEdgeBtn = document.getElementById('add-edge-btn');
        this.deleteBtn = document.getElementById('delete-btn');
        this.directedToggle = document.getElementById('directed-toggle');
        this.weightedToggle = document.getElementById('weighted-toggle');
        this.algorithmSelect = document.getElementById('algorithm-select');
        this.runAlgorithmBtn = document.getElementById('run-algorithm-btn');
        this.stopAlgorithmBtn = document.getElementById('stop-algorithm-btn');
        this.speedSlider = document.getElementById('speed-slider');
        this.speedValue = document.getElementById('speed-value');
        this.clearBtn = document.getElementById('clear-btn');
        this.saveBtn = document.getElementById('save-btn');
        this.loadBtn = document.getElementById('load-btn');
        this.fileInput = document.getElementById('file-input');
        this.templateSelect = document.getElementById('template-select');
        this.loadTemplateBtn = document.getElementById('load-template-btn');
        
        // 정보 표시 요소들
        this.nodeCountEl = document.getElementById('node-count');
        this.edgeCountEl = document.getElementById('edge-count');
        this.treeHeightEl = document.getElementById('tree-height');
        this.treeBalanceEl = document.getElementById('tree-balance');
        this.algorithmStepsEl = document.getElementById('algorithm-steps');
        this.algorithmExplanationEl = document.getElementById('algorithm-explanation');
        
        // 모달 요소들
        this.modalOverlay = document.getElementById('modal-overlay');
        this.modalTitle = document.getElementById('modal-title');
        this.modalText = document.getElementById('modal-text');
        this.modalInput = document.getElementById('modal-input');
        this.modalNumber = document.getElementById('modal-number');
        this.modalClose = document.getElementById('modal-close');
        this.modalCancel = document.getElementById('modal-cancel');
        this.modalOk = document.getElementById('modal-ok');
    }
    
    bindEvents() {
        // 모드 전환
        this.graphModeBtn.addEventListener('click', () => this.switchMode('graph'));
        this.treeModeBtn.addEventListener('click', () => this.switchMode('tree'));
        
        // 기본 조작 버튼들
        this.addNodeBtn.addEventListener('click', () => this.setTool('addNode'));
        this.addEdgeBtn.addEventListener('click', () => this.setTool('addEdge'));
        this.deleteBtn.addEventListener('click', () => this.setTool('delete'));
        
        // 옵션 토글들
        this.directedToggle.addEventListener('change', (e) => {
            this.isDirected = e.target.checked;
            this.updateEdgeVisuals();
        });
        
        this.weightedToggle.addEventListener('change', (e) => {
            this.isWeighted = e.target.checked;
            this.updateWeightVisuals();
        });
        
        // 알고리즘 실행
        this.runAlgorithmBtn.addEventListener('click', () => this.runAlgorithm());
        this.stopAlgorithmBtn.addEventListener('click', () => this.stopAlgorithm());
        
        // 속도 조절
        this.speedSlider.addEventListener('input', (e) => {
            const speed = parseInt(e.target.value);
            this.speedValue.textContent = speed;
            this.animationSpeed = 1100 - (speed * 100); // 1000ms ~ 100ms
        });
        
        // 파일 조작
        this.clearBtn.addEventListener('click', () => this.clearAll());
        this.saveBtn.addEventListener('click', () => this.saveToFile());
        this.loadBtn.addEventListener('click', () => this.fileInput.click());
        this.fileInput.addEventListener('change', (e) => this.loadFromFile(e));
        
        // 템플릿 로드
        this.loadTemplateBtn.addEventListener('click', () => this.loadTemplate());
        
        // 캔버스 이벤트
        this.canvas.addEventListener('click', (e) => this.handleCanvasClick(e));
        this.canvas.addEventListener('contextmenu', (e) => this.handleCanvasRightClick(e));
        this.canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        this.canvas.addEventListener('mouseup', (e) => this.handleMouseUp(e));
        
        // 모달 이벤트
        this.modalClose.addEventListener('click', () => this.hideModal());
        this.modalCancel.addEventListener('click', () => this.hideModal());
        this.modalOk.addEventListener('click', () => this.handleModalOk());
        this.modalOverlay.addEventListener('click', (e) => {
            if (e.target === this.modalOverlay) this.hideModal();
        });
        
        // 키보드 이벤트
        document.addEventListener('keydown', (e) => this.handleKeyDown(e));
        
        // 줌 컨트롤
        document.getElementById('zoom-in-btn').addEventListener('click', () => this.zoomIn());
        document.getElementById('zoom-out-btn').addEventListener('click', () => this.zoomOut());
        document.getElementById('reset-view-btn').addEventListener('click', () => this.resetView());
    }
    
    switchMode(newMode) {
        if (this.algorithmRunning) {
            this.showMessage('알고리즘 실행 중에는 모드를 변경할 수 없습니다.');
            return;
        }
        
        this.mode = newMode;
        
        // 버튼 활성화 상태 업데이트
        this.graphModeBtn.classList.toggle('active', newMode === 'graph');
        this.treeModeBtn.classList.toggle('active', newMode === 'tree');
        
        // UI 요소 표시/숨김
        document.getElementById('graph-options').style.display = newMode === 'graph' ? 'flex' : 'none';
        document.getElementById('tree-height-info').style.display = newMode === 'tree' ? 'block' : 'none';
        document.getElementById('tree-balance-info').style.display = newMode === 'tree' ? 'block' : 'none';
        document.getElementById('graph-instructions').style.display = newMode === 'graph' ? 'block' : 'none';
        document.getElementById('tree-instructions').style.display = newMode === 'tree' ? 'block' : 'none';
        
        // 알고리즘 옵션 업데이트
        this.updateAlgorithmOptions();
        
        // 기존 데이터 초기화 확인
        if (this.nodes.size > 0) {
            this.showConfirmDialog(
                '모드 변경',
                '모드를 변경하면 현재 그래프가 초기화됩니다. 계속하시겠습니까?',
                () => {
                    this.clearAll();
                    this.updateUI();
                },
                () => {
                    // 취소된 경우 이전 모드로 되돌림
                    this.mode = newMode === 'graph' ? 'tree' : 'graph';
                    this.graphModeBtn.classList.toggle('active', this.mode === 'graph');
                    this.treeModeBtn.classList.toggle('active', this.mode === 'tree');
                }
            );
        }
        
        this.updateUI();
    }
    
    updateAlgorithmOptions() {
        const graphAlgorithms = document.getElementById('graph-algorithms');
        const treeAlgorithms = document.getElementById('tree-algorithms');
        
        if (this.mode === 'graph') {
            graphAlgorithms.style.display = 'block';
            treeAlgorithms.style.display = 'none';
        } else {
            graphAlgorithms.style.display = 'none';
            treeAlgorithms.style.display = 'block';
        }
        
        this.algorithmSelect.value = '';
    }
    
    setTool(tool) {
        // 현재 도구와 같은 도구를 클릭하면 해제
        if (this.currentTool === tool) {
            this.currentTool = null;
            tool = null;
        } else {
            this.currentTool = tool;
        }
        
        this.clearSelection();
        this.firstSelectedNode = null; // 간선 추가 상태 초기화
        
        // 버튼 활성화 상태 표시
        document.querySelectorAll('.tool-btn').forEach(btn => btn.classList.remove('active'));
        if (tool === 'addNode') this.addNodeBtn.classList.add('active');
        else if (tool === 'addEdge') this.addEdgeBtn.classList.add('active');
        else if (tool === 'delete') this.deleteBtn.classList.add('active');
        
        // 커서 스타일 변경
        if (tool === 'addNode') {
            this.canvas.style.cursor = 'crosshair';
        } else if (tool === 'addEdge') {
            this.canvas.style.cursor = 'pointer';
        } else if (tool === 'delete') {
            this.canvas.style.cursor = 'not-allowed';
        } else {
            this.canvas.style.cursor = 'default';
        }
        
        // 상태 메시지 표시
        if (tool === 'addNode') {
            this.showMessage('클릭하여 노드를 추가하세요.');
        } else if (tool === 'addEdge') {
            this.showMessage('연결할 첫 번째 노드를 클릭하세요.');
        } else if (tool === 'delete') {
            this.showMessage('삭제할 노드나 간선을 클릭하세요.');
        } else {
            this.showMessage('');
        }
    }
    
    handleCanvasClick(e) {
        if (this.algorithmRunning) return;
        
        // SVG 좌표계로 변환
        const svgPoint = this.getSVGPoint(e);
        const x = svgPoint.x;
        const y = svgPoint.y;
        
        // 클릭된 요소 확인
        const clickedNode = this.getNodeAt(x, y);
        const clickedEdge = this.getEdgeAt(x, y);
        
        if (this.currentTool === 'addNode' && !clickedNode) {
            this.addNode(x, y);
        } else if (this.currentTool === 'addEdge' && clickedNode) {
            this.handleEdgeCreation(clickedNode);
        } else if (this.currentTool === 'delete') {
            if (clickedNode) {
                this.deleteNode(clickedNode);
            } else if (clickedEdge) {
                this.deleteEdge(clickedEdge);
            }
        } else if (clickedNode && this.mode === 'tree' && !this.currentTool) {
            // 트리 모드에서 노드 클릭 시 자식 노드 추가
            this.addChildNode(clickedNode);
        } else if (!this.currentTool && !clickedNode) {
            // 기본 모드에서 빈 공간 클릭 시 노드 추가
            this.addNode(x, y);
        }
    }
    
    handleCanvasRightClick(e) {
        e.preventDefault();
        if (this.algorithmRunning) return;
        
        const svgPoint = this.getSVGPoint(e);
        const x = svgPoint.x;
        const y = svgPoint.y;
        
        const clickedNode = this.getNodeAt(x, y);
        const clickedEdge = this.getEdgeAt(x, y);
        
        if (clickedNode) {
            this.showNodeContextMenu(clickedNode, x, y);
        } else if (clickedEdge) {
            this.showEdgeContextMenu(clickedEdge, x, y);
        }
    }
    
    handleMouseDown(e) {
        if (this.algorithmRunning) return;
        
        const svgPoint = this.getSVGPoint(e);
        const x = svgPoint.x;
        const y = svgPoint.y;
        
        const clickedNode = this.getNodeAt(x, y);
        
        // 도구가 선택되지 않았고 노드를 클릭한 경우에만 드래그 시작
        if (!this.currentTool && clickedNode) {
            this.draggedNode = clickedNode;
            this.dragOffset.x = x - clickedNode.x;
            this.dragOffset.y = y - clickedNode.y;
            this.canvas.style.cursor = 'grabbing';
            e.preventDefault();
        }
    }
    
    handleMouseMove(e) {
        if (!this.draggedNode) return;
        
        const svgPoint = this.getSVGPoint(e);
        const x = svgPoint.x;
        const y = svgPoint.y;
        
        this.moveNode(this.draggedNode, x - this.dragOffset.x, y - this.dragOffset.y);
        e.preventDefault();
    }
    
    handleMouseUp(e) {
        if (this.draggedNode) {
            this.draggedNode = null;
            this.canvas.style.cursor = this.currentTool ? 
                (this.currentTool === 'addNode' ? 'crosshair' : 
                 this.currentTool === 'addEdge' ? 'pointer' : 'not-allowed') : 'default';
        }
    }
    
    addNode(x, y, value = null) {
        const id = `node${this.nodeIdCounter++}`;
        const nodeValue = value || this.nodeIdCounter - 1;
        
        const nodeElement = this.createNodeElement(id, x, y, nodeValue);
        this.nodesGroup.appendChild(nodeElement);
        
        const node = {
            id,
            x,
            y,
            value: nodeValue,
            element: nodeElement,
            children: [], // 트리 모드용
            parent: null   // 트리 모드용
        };
        
        this.nodes.set(id, node);
        
        // 트리 모드에서 첫 번째 노드는 루트로 설정
        if (this.mode === 'tree' && this.nodes.size === 1) {
            this.treeRoot = node;
        }
        
        this.updateUI();
        return node;
    }
    
    createNodeElement(id, x, y, value) {
        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        g.classList.add('node');
        g.setAttribute('data-id', id);
        g.setAttribute('transform', `translate(${x}, ${y})`);
        
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('r', '20');
        
        const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        text.textContent = value;
        
        g.appendChild(circle);
        g.appendChild(text);
        
        return g;
    }
    
    addEdge(sourceId, targetId, weight = 1) {
        if (sourceId === targetId && this.mode === 'tree') {
            this.showMessage('트리에서는 자기 루프가 허용되지 않습니다.');
            return null;
        }
        
        // 트리 모드에서 사이클 검사
        if (this.mode === 'tree' && this.wouldCreateCycle(sourceId, targetId)) {
            this.showMessage('트리에서는 사이클이 허용되지 않습니다.');
            return null;
        }
        
        const id = `edge${this.edgeIdCounter++}`;
        const source = this.nodes.get(sourceId);
        const target = this.nodes.get(targetId);
        
        const edgeElement = this.createEdgeElement(id, source, target, weight);
        this.edgesGroup.appendChild(edgeElement);
        
        const edge = {
            id,
            source: sourceId,
            target: targetId,
            weight,
            element: edgeElement
        };
        
        this.edges.set(id, edge);
        
        // 트리 모드에서 부모-자식 관계 설정
        if (this.mode === 'tree') {
            target.parent = source;
            source.children.push(target);
        }
        
        this.updateUI();
        return edge;
    }
    
    createEdgeElement(id, source, target, weight) {
        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        g.classList.add('edge');
        g.setAttribute('data-id', id);
        
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', source.x);
        line.setAttribute('y1', source.y);
        line.setAttribute('x2', target.x);
        line.setAttribute('y2', target.y);
        
        if (this.isDirected) {
            line.setAttribute('marker-end', 'url(#arrowhead)');
        }
        
        g.appendChild(line);
        
        // 가중치 표시
        if (this.isWeighted && weight !== 1) {
            const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            text.classList.add('edge-weight');
            text.setAttribute('x', (source.x + target.x) / 2);
            text.setAttribute('y', (source.y + target.y) / 2);
            text.textContent = weight;
            g.appendChild(text);
        }
        
        return g;
    }
    
    wouldCreateCycle(sourceId, targetId) {
        // 간단한 사이클 검사: target에서 source로 가는 경로가 있는지 확인
        const visited = new Set();
        
        function dfs(nodeId) {
            if (visited.has(nodeId)) return false;
            if (nodeId === sourceId) return true;
            
            visited.add(nodeId);
            const node = this.nodes.get(nodeId);
            
            for (const child of node.children) {
                if (dfs(child.id)) return true;
            }
            
            return false;
        }
        
        return dfs.call(this, targetId);
    }
    
    getNodeAt(x, y) {
        for (const node of this.nodes.values()) {
            const distance = Math.sqrt((node.x - x) ** 2 + (node.y - y) ** 2);
            if (distance <= 20) return node;
        }
        return null;
    }
    
    getEdgeAt(x, y) {
        for (const edge of this.edges.values()) {
            const source = this.nodes.get(edge.source);
            const target = this.nodes.get(edge.target);
            
            const distance = this.distanceToLine(x, y, source.x, source.y, target.x, target.y);
            if (distance <= 5) return edge;
        }
        return null;
    }
    
    distanceToLine(px, py, x1, y1, x2, y2) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const length = Math.sqrt(dx * dx + dy * dy);
        
        if (length === 0) return Math.sqrt((px - x1) ** 2 + (py - y1) ** 2);
        
        const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (length * length)));
        const projection = { x: x1 + t * dx, y: y1 + t * dy };
        
        return Math.sqrt((px - projection.x) ** 2 + (py - projection.y) ** 2);
    }
    
    moveNode(node, newX, newY) {
        // 캔버스 경계 체크
        newX = Math.max(20, Math.min(780, newX));
        newY = Math.max(20, Math.min(580, newY));
        
        node.x = newX;
        node.y = newY;
        node.element.setAttribute('transform', `translate(${newX}, ${newY})`);
        
        // 연결된 간선들 업데이트
        this.updateNodeEdges(node);
        
        // 트리 모드에서는 레이아웃 재계산
        if (this.mode === 'tree') {
            this.updateTreeLayout();
        }
    }
    
    updateNodeEdges(node) {
        for (const edge of this.edges.values()) {
            if (edge.source === node.id || edge.target === node.id) {
                const source = this.nodes.get(edge.source);
                const target = this.nodes.get(edge.target);
                
                const line = edge.element.querySelector('line');
                line.setAttribute('x1', source.x);
                line.setAttribute('y1', source.y);
                line.setAttribute('x2', target.x);
                line.setAttribute('y2', target.y);
                
                // 가중치 텍스트 위치 업데이트
                const weightText = edge.element.querySelector('.edge-weight');
                if (weightText) {
                    weightText.setAttribute('x', (source.x + target.x) / 2);
                    weightText.setAttribute('y', (source.y + target.y) / 2);
                }
            }
        }
    }
    
    deleteNode(node) {
        // 연결된 간선들 삭제
        const edgesToDelete = [];
        for (const edge of this.edges.values()) {
            if (edge.source === node.id || edge.target === node.id) {
                edgesToDelete.push(edge);
            }
        }
        
        edgesToDelete.forEach(edge => this.deleteEdge(edge));
        
        // 트리 모드에서 부모-자식 관계 정리
        if (this.mode === 'tree') {
            if (node.parent) {
                const parentIndex = node.parent.children.indexOf(node);
                if (parentIndex > -1) {
                    node.parent.children.splice(parentIndex, 1);
                }
            }
            
            // 자식 노드들의 부모 참조 제거
            node.children.forEach(child => {
                child.parent = null;
            });
            
            // 루트 노드 삭제 시 새로운 루트 설정
            if (this.treeRoot === node) {
                this.treeRoot = node.children[0] || null;
            }
        }
        
        // DOM에서 제거
        node.element.remove();
        this.nodes.delete(node.id);
        
        this.updateUI();
    }
    
    deleteEdge(edge) {
        // 트리 모드에서 부모-자식 관계 정리
        if (this.mode === 'tree') {
            const source = this.nodes.get(edge.source);
            const target = this.nodes.get(edge.target);
            
            if (target.parent === source) {
                target.parent = null;
                const childIndex = source.children.indexOf(target);
                if (childIndex > -1) {
                    source.children.splice(childIndex, 1);
                }
            }
        }
        
        edge.element.remove();
        this.edges.delete(edge.id);
        
        this.updateUI();
    }
    
    clearSelection() {
        this.selectedNodes.clear();
        this.selectedEdges.clear();
        
        // 첫 번째 선택 노드의 선택 상태도 해제
        if (this.firstSelectedNode) {
            this.firstSelectedNode.element.classList.remove('selected');
            this.firstSelectedNode = null;
        }
        
        document.querySelectorAll('.node').forEach(node => {
            node.classList.remove('selected');
        });
        
        document.querySelectorAll('.edge').forEach(edge => {
            edge.classList.remove('selected');
        });
    }
    
    clearAll() {
        this.nodes.clear();
        this.edges.clear();
        this.nodeIdCounter = 1;
        this.edgeIdCounter = 1;
        this.treeRoot = null;
        this.selectedNodes.clear();
        this.selectedEdges.clear();
        
        this.nodesGroup.innerHTML = '';
        this.edgesGroup.innerHTML = '';
        
        this.stopAlgorithm();
        this.updateUI();
    }
    
    updateUI() {
        // 정보 표시 업데이트
        this.nodeCountEl.textContent = this.nodes.size;
        this.edgeCountEl.textContent = this.edges.size;
        
        if (this.mode === 'tree' && this.treeRoot) {
            const height = this.calculateTreeHeight(this.treeRoot);
            const isBalanced = this.isTreeBalanced(this.treeRoot);
            
            this.treeHeightEl.textContent = height;
            this.treeBalanceEl.textContent = isBalanced ? '예' : '아니오';
        }
    }
    
    calculateTreeHeight(node) {
        if (!node || node.children.length === 0) return 0;
        
        let maxHeight = 0;
        for (const child of node.children) {
            const childHeight = this.calculateTreeHeight(child);
            maxHeight = Math.max(maxHeight, childHeight);
        }
        
        return maxHeight + 1;
    }
    
    isTreeBalanced(node) {
        if (!node) return true;
        
        const leftHeight = node.children[0] ? this.calculateTreeHeight(node.children[0]) : 0;
        const rightHeight = node.children[1] ? this.calculateTreeHeight(node.children[1]) : 0;
        
        if (Math.abs(leftHeight - rightHeight) > 1) return false;
        
        return node.children.every(child => this.isTreeBalanced(child));
    }
    
    showMessage(message) {
        this.algorithmExplanationEl.textContent = message;
        setTimeout(() => {
            this.algorithmExplanationEl.textContent = '';
        }, 3000);
    }
    
    showConfirmDialog(title, message, onConfirm, onCancel) {
        this.modalTitle.textContent = title;
        this.modalText.textContent = message;
        this.modalInput.style.display = 'none';
        this.modalNumber.style.display = 'none';
        
        this.modalOverlay.style.display = 'flex';
        
        this.modalOk.onclick = () => {
            this.hideModal();
            onConfirm && onConfirm();
        };
        
        this.modalCancel.onclick = () => {
            this.hideModal();
            onCancel && onCancel();
        };
    }
    
    hideModal() {
        this.modalOverlay.style.display = 'none';
    }
    
    handleKeyDown(e) {
        if (e.key === 'Delete' && !this.algorithmRunning) {
            // 선택된 요소들 삭제
            this.selectedNodes.forEach(nodeId => {
                const node = this.nodes.get(nodeId);
                if (node) this.deleteNode(node);
            });
            
            this.selectedEdges.forEach(edgeId => {
                const edge = this.edges.get(edgeId);
                if (edge) this.deleteEdge(edge);
            });
        } else if (e.ctrlKey && e.key === 'z') {
            // 실행 취소 (향후 구현)
            e.preventDefault();
        }
    }
    
    // 줌 기능들
    zoomIn() {
        const currentViewBox = this.canvas.viewBox.baseVal;
        const scale = 0.8;
        const newWidth = currentViewBox.width * scale;
        const newHeight = currentViewBox.height * scale;
        const newX = currentViewBox.x + (currentViewBox.width - newWidth) / 2;
        const newY = currentViewBox.y + (currentViewBox.height - newHeight) / 2;
        
        this.canvas.setAttribute('viewBox', `${newX} ${newY} ${newWidth} ${newHeight}`);
    }
    
    zoomOut() {
        const currentViewBox = this.canvas.viewBox.baseVal;
        const scale = 1.25;
        const newWidth = currentViewBox.width * scale;
        const newHeight = currentViewBox.height * scale;
        const newX = currentViewBox.x - (newWidth - currentViewBox.width) / 2;
        const newY = currentViewBox.y - (newHeight - currentViewBox.height) / 2;
        
        this.canvas.setAttribute('viewBox', `${newX} ${newY} ${newWidth} ${newHeight}`);
    }
    
    resetView() {
        this.canvas.setAttribute('viewBox', '0 0 800 600');
    }
    
    // 그래프 모드 전용 기능들
    handleEdgeCreation(clickedNode) {
        if (!this.firstSelectedNode) {
            this.firstSelectedNode = clickedNode;
            clickedNode.element.classList.add('selected');
            this.showMessage(`노드 ${clickedNode.value}가 선택되었습니다. 연결할 대상 노드를 선택하세요.`);
        } else if (this.firstSelectedNode === clickedNode) {
            // 같은 노드를 다시 클릭한 경우 선택 해제
            this.firstSelectedNode.element.classList.remove('selected');
            this.firstSelectedNode = null;
            this.showMessage('노드 선택이 해제되었습니다.');
        } else {
            // 두 번째 노드 선택됨 - 간선 생성
            const sourceId = this.firstSelectedNode.id;
            const targetId = clickedNode.id;
            
            // 이미 연결되어 있는지 확인
            const existingEdge = Array.from(this.edges.values()).find(edge => 
                (edge.source === sourceId && edge.target === targetId) ||
                (!this.isDirected && edge.source === targetId && edge.target === sourceId)
            );
            
            if (existingEdge) {
                this.showMessage('이미 연결된 노드들입니다.');
            } else {
                if (this.isWeighted) {
                    this.showWeightInputDialog(sourceId, targetId);
                } else {
                    this.addEdge(sourceId, targetId, 1);
                    this.showMessage(`간선이 추가되었습니다: ${this.firstSelectedNode.value} → ${clickedNode.value}`);
                }
            }
            
            this.firstSelectedNode.element.classList.remove('selected');
            this.firstSelectedNode = null;
        }
    }
    
    showWeightInputDialog(sourceId, targetId) {
        this.modalTitle.textContent = '가중치 입력';
        this.modalText.textContent = '간선의 가중치를 입력하세요:';
        this.modalInput.style.display = 'none';
        this.modalNumber.style.display = 'block';
        this.modalNumber.value = '1';
        this.modalNumber.focus();
        
        this.modalOverlay.style.display = 'flex';
        
        this.modalOk.onclick = () => {
            const weight = parseFloat(this.modalNumber.value) || 1;
            this.addEdge(sourceId, targetId, weight);
            this.hideModal();
            
            const source = this.nodes.get(sourceId);
            const target = this.nodes.get(targetId);
            this.showMessage(`가중치 ${weight}의 간선이 추가되었습니다: ${source.value} → ${target.value}`);
        };
        
        this.modalNumber.onkeydown = (e) => {
            if (e.key === 'Enter') {
                this.modalOk.onclick();
            }
        };
    }
    
    addChildNode(parentNode) {
        if (this.mode !== 'tree') return;
        
        // 트리에서 새 자식 노드의 위치 계산
        const childCount = parentNode.children.length;
        const startX = parentNode.x - (childCount * 60) + 30;
        const newX = startX + (childCount * 120);
        const newY = parentNode.y + 80;
        
        const childNode = this.addNode(newX, newY);
        this.addEdge(parentNode.id, childNode.id, 1);
        
        // 트리 레이아웃 재계산
        this.updateTreeLayout();
        
        this.showMessage(`자식 노드가 추가되었습니다.`);
    }
    
    updateTreeLayout() {
        if (this.mode !== 'tree' || !this.treeRoot) return;
        
        // 트리 레이아웃 알고리즘 (레벨별 정렬)
        const levels = this.calculateTreeLevels(this.treeRoot);
        const canvasWidth = 800;
        const canvasHeight = 600;
        const levelHeight = Math.min(100, canvasHeight / (levels.length + 1));
        
        levels.forEach((levelNodes, levelIndex) => {
            const y = 50 + (levelIndex * levelHeight);
            const nodeWidth = canvasWidth / (levelNodes.length + 1);
            
            levelNodes.forEach((node, nodeIndex) => {
                const x = nodeWidth * (nodeIndex + 1);
                this.moveNode(node, x, y);
            });
        });
    }
    
    calculateTreeLevels(root) {
        const levels = [];
        const queue = [{ node: root, level: 0 }];
        
        while (queue.length > 0) {
            const { node, level } = queue.shift();
            
            if (!levels[level]) {
                levels[level] = [];
            }
            levels[level].push(node);
            
            node.children.forEach(child => {
                queue.push({ node: child, level: level + 1 });
            });
        }
        
        return levels;
    }
    
    updateEdgeVisuals() {
        this.edges.forEach(edge => {
            const line = edge.element.querySelector('line');
            if (this.isDirected) {
                line.setAttribute('marker-end', 'url(#arrowhead)');
            } else {
                line.removeAttribute('marker-end');
            }
        });
    }
    
    updateWeightVisuals() {
        this.edges.forEach(edge => {
            const weightText = edge.element.querySelector('.edge-weight');
            if (this.isWeighted && edge.weight !== 1) {
                if (!weightText) {
                    const source = this.nodes.get(edge.source);
                    const target = this.nodes.get(edge.target);
                    
                    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
                    text.classList.add('edge-weight');
                    text.setAttribute('x', (source.x + target.x) / 2);
                    text.setAttribute('y', (source.y + target.y) / 2);
                    text.textContent = edge.weight;
                    edge.element.appendChild(text);
                }
            } else if (weightText) {
                weightText.remove();
            }
        });
    }
    
    showNodeContextMenu(node, x, y) {
        this.showInputDialog('노드 값 편집', `노드의 값을 입력하세요:`, node.value.toString(), (newValue) => {
            node.value = newValue;
            const textElement = node.element.querySelector('text');
            textElement.textContent = newValue;
        });
    }
    
    showEdgeContextMenu(edge, x, y) {
        if (this.isWeighted) {
            this.showInputDialog('가중치 편집', '간선의 가중치를 입력하세요:', edge.weight.toString(), (newWeight) => {
                const weight = parseFloat(newWeight) || 1;
                edge.weight = weight;
                
                const weightText = edge.element.querySelector('.edge-weight');
                if (weightText) {
                    weightText.textContent = weight;
                } else if (weight !== 1) {
                    const source = this.nodes.get(edge.source);
                    const target = this.nodes.get(edge.target);
                    
                    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
                    text.classList.add('edge-weight');
                    text.setAttribute('x', (source.x + target.x) / 2);
                    text.setAttribute('y', (source.y + target.y) / 2);
                    text.textContent = weight;
                    edge.element.appendChild(text);
                }
            });
        }
    }
    
    showInputDialog(title, message, defaultValue, callback) {
        this.modalTitle.textContent = title;
        this.modalText.textContent = message;
        this.modalInput.style.display = 'block';
        this.modalNumber.style.display = 'none';
        this.modalInput.value = defaultValue;
        this.modalInput.focus();
        this.modalInput.select();
        
        this.modalOverlay.style.display = 'flex';
        
        this.modalOk.onclick = () => {
            const value = this.modalInput.value.trim();
            if (value) {
                callback(value);
            }
            this.hideModal();
        };
        
        this.modalInput.onkeydown = (e) => {
            if (e.key === 'Enter') {
                this.modalOk.onclick();
            }
        };
    }
    
    handleModalOk() {
        // 기본 핸들러 - 구체적인 모달들은 자체 핸들러를 설정
        this.hideModal();
    }
    
    // 알고리즘 실행 기능들
    runAlgorithm() {
        const selectedAlgorithm = this.algorithmSelect.value;
        if (!selectedAlgorithm) {
            this.showMessage('알고리즘을 선택해주세요.');
            return;
        }
        
        if (this.nodes.size === 0) {
            this.showMessage('노드가 없습니다. 먼저 노드를 추가해주세요.');
            return;
        }
        
        this.algorithmRunning = true;
        this.runAlgorithmBtn.style.display = 'none';
        this.stopAlgorithmBtn.style.display = 'inline-block';
        
        // 모든 노드와 간선의 시각적 상태 초기화
        this.resetVisualStates();
        
        switch (selectedAlgorithm) {
            case 'dfs':
                this.runDFS();
                break;
            case 'bfs':
                this.runBFS();
                break;
            case 'dijkstra':
                this.runDijkstra();
                break;
            case 'preorder':
                this.runPreorderTraversal();
                break;
            case 'inorder':
                this.runInorderTraversal();
                break;
            case 'postorder':
                this.runPostorderTraversal();
                break;
            case 'height':
                this.calculateTreeHeightAnimation();
                break;
        }
    }
    
    stopAlgorithm() {
        this.algorithmRunning = false;
        this.runAlgorithmBtn.style.display = 'inline-block';
        this.stopAlgorithmBtn.style.display = 'none';
        
        if (this.animationTimer) {
            clearTimeout(this.animationTimer);
            this.animationTimer = null;
        }
        
        this.resetVisualStates();
        this.algorithmStepsEl.innerHTML = '';
        this.algorithmExplanationEl.textContent = '알고리즘 실행이 중지되었습니다.';
    }
    
    resetVisualStates() {
        document.querySelectorAll('.node').forEach(node => {
            node.classList.remove('visited', 'current');
        });
        
        document.querySelectorAll('.edge').forEach(edge => {
            edge.classList.remove('visited');
        });
    }
    
    // 파일 저장/불러오기
    saveToFile() {
        const data = {
            mode: this.mode,
            isDirected: this.isDirected,
            isWeighted: this.isWeighted,
            nodes: Array.from(this.nodes.values()).map(node => ({
                id: node.id,
                x: node.x,
                y: node.y,
                value: node.value
            })),
            edges: Array.from(this.edges.values()).map(edge => ({
                id: edge.id,
                source: edge.source,
                target: edge.target,
                weight: edge.weight
            })),
            treeRoot: this.treeRoot ? this.treeRoot.id : null
        };
        
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `graph-tree-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        this.showMessage('파일이 저장되었습니다.');
    }
    
    loadFromFile(event) {
        const file = event.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = JSON.parse(e.target.result);
                this.loadData(data);
                this.showMessage('파일이 로드되었습니다.');
            } catch (error) {
                this.showMessage('파일 형식이 올바르지 않습니다.');
            }
        };
        reader.readAsText(file);
    }
    
    loadData(data) {
        this.clearAll();
        
        // 모드 및 옵션 설정
        this.switchMode(data.mode);
        this.isDirected = data.isDirected || false;
        this.isWeighted = data.isWeighted || false;
        this.directedToggle.checked = this.isDirected;
        this.weightedToggle.checked = this.isWeighted;
        
        // 노드 복원
        data.nodes.forEach(nodeData => {
            const node = this.addNode(nodeData.x, nodeData.y, nodeData.value);
            node.id = nodeData.id;
            this.nodes.set(nodeData.id, node);
            node.element.setAttribute('data-id', nodeData.id);
        });
        
        // 간선 복원
        data.edges.forEach(edgeData => {
            const edge = this.addEdge(edgeData.source, edgeData.target, edgeData.weight);
            if (edge) {
                edge.id = edgeData.id;
                this.edges.set(edgeData.id, edge);
                edge.element.setAttribute('data-id', edgeData.id);
            }
        });
        
        // 트리 루트 설정
        if (data.treeRoot) {
            this.treeRoot = this.nodes.get(data.treeRoot);
        }
        
        // ID 카운터 업데이트
        this.nodeIdCounter = Math.max(...Array.from(this.nodes.keys()).map(id => parseInt(id.replace('node', '')))) + 1;
        this.edgeIdCounter = Math.max(...Array.from(this.edges.keys()).map(id => parseInt(id.replace('edge', '')))) + 1;
        
        this.updateUI();
    }
    
    // 템플릿 로드
    loadTemplate() {
        const templateType = this.templateSelect.value;
        if (!templateType) {
            this.showMessage('템플릿을 선택해주세요.');
            return;
        }
        
        this.clearAll();
        
        switch (templateType) {
            case 'complete':
                this.loadCompleteGraph();
                break;
            case 'star':
                this.loadStarGraph();
                break;
            case 'cycle':
                this.loadCycleGraph();
                break;
            case 'path':
                this.loadPathGraph();
                break;
            case 'binary-tree':
                this.loadBinaryTree();
                break;
            case 'binary-search-tree':
                this.loadBinarySearchTree();
                break;
            case 'heap':
                this.loadHeapTree();
                break;
            case 'balanced':
                this.loadBalancedTree();
                break;
        }
        
        this.templateSelect.value = '';
        this.updateUI();
    }
    
    loadCompleteGraph() {
        this.switchMode('graph');
        const nodeCount = 5;
        const centerX = 400, centerY = 300, radius = 150;
        
        // 원형으로 노드 배치
        for (let i = 0; i < nodeCount; i++) {
            const angle = (i * 2 * Math.PI) / nodeCount;
            const x = centerX + radius * Math.cos(angle);
            const y = centerY + radius * Math.sin(angle);
            this.addNode(x, y, i + 1);
        }
        
        // 모든 노드 쌍을 연결
        const nodeIds = Array.from(this.nodes.keys());
        for (let i = 0; i < nodeIds.length; i++) {
            for (let j = i + 1; j < nodeIds.length; j++) {
                this.addEdge(nodeIds[i], nodeIds[j], 1);
            }
        }
    }
    
    loadStarGraph() {
        this.switchMode('graph');
        const centerNode = this.addNode(400, 300, 1);
        const nodeCount = 6;
        const radius = 100;
        
        for (let i = 1; i < nodeCount; i++) {
            const angle = ((i - 1) * 2 * Math.PI) / (nodeCount - 1);
            const x = 400 + radius * Math.cos(angle);
            const y = 300 + radius * Math.sin(angle);
            const node = this.addNode(x, y, i + 1);
            this.addEdge(centerNode.id, node.id, 1);
        }
    }
    
    loadBinaryTree() {
        this.switchMode('tree');
        const root = this.addNode(400, 50, 1);
        this.treeRoot = root;
        
        // 레벨 2
        const node2 = this.addNode(300, 130, 2);
        const node3 = this.addNode(500, 130, 3);
        this.addEdge(root.id, node2.id, 1);
        this.addEdge(root.id, node3.id, 1);
        
        // 레벨 3
        const node4 = this.addNode(250, 210, 4);
        const node5 = this.addNode(350, 210, 5);
        const node6 = this.addNode(450, 210, 6);
        const node7 = this.addNode(550, 210, 7);
        
        this.addEdge(node2.id, node4.id, 1);
        this.addEdge(node2.id, node5.id, 1);
        this.addEdge(node3.id, node6.id, 1);
        this.addEdge(node3.id, node7.id, 1);
    }
    
    loadCycleGraph() {
        this.switchMode('graph');
        const nodeCount = 6;
        const centerX = 400, centerY = 300, radius = 120;
        
        const nodes = [];
        for (let i = 0; i < nodeCount; i++) {
            const angle = (i * 2 * Math.PI) / nodeCount;
            const x = centerX + radius * Math.cos(angle);
            const y = centerY + radius * Math.sin(angle);
            nodes.push(this.addNode(x, y, i + 1));
        }
        
        // 순환 연결
        for (let i = 0; i < nodeCount; i++) {
            const next = (i + 1) % nodeCount;
            this.addEdge(nodes[i].id, nodes[next].id, 1);
        }
    }
    
    loadPathGraph() {
        this.switchMode('graph');
        const nodeCount = 6;
        const startX = 100, y = 300, spacing = 120;
        
        const nodes = [];
        for (let i = 0; i < nodeCount; i++) {
            const x = startX + (i * spacing);
            nodes.push(this.addNode(x, y, i + 1));
        }
        
        // 경로 연결
        for (let i = 0; i < nodeCount - 1; i++) {
            this.addEdge(nodes[i].id, nodes[i + 1].id, 1);
        }
    }
    
    loadBinarySearchTree() {
        this.switchMode('tree');
        const root = this.addNode(400, 50, 5);
        this.treeRoot = root;
        
        const node3 = this.addNode(300, 130, 3);
        const node7 = this.addNode(500, 130, 7);
        this.addEdge(root.id, node3.id, 1);
        this.addEdge(root.id, node7.id, 1);
        
        const node2 = this.addNode(250, 210, 2);
        const node4 = this.addNode(350, 210, 4);
        const node6 = this.addNode(450, 210, 6);
        const node8 = this.addNode(550, 210, 8);
        
        this.addEdge(node3.id, node2.id, 1);
        this.addEdge(node3.id, node4.id, 1);
        this.addEdge(node7.id, node6.id, 1);
        this.addEdge(node7.id, node8.id, 1);
        
        const node1 = this.addNode(200, 290, 1);
        const node9 = this.addNode(600, 290, 9);
        this.addEdge(node2.id, node1.id, 1);
        this.addEdge(node8.id, node9.id, 1);
    }
    
    loadHeapTree() {
        this.switchMode('tree');
        const root = this.addNode(400, 50, 10);
        this.treeRoot = root;
        
        const node8 = this.addNode(300, 130, 8);
        const node9 = this.addNode(500, 130, 9);
        this.addEdge(root.id, node8.id, 1);
        this.addEdge(root.id, node9.id, 1);
        
        const node5 = this.addNode(250, 210, 5);
        const node7 = this.addNode(350, 210, 7);
        const node3 = this.addNode(450, 210, 3);
        const node4 = this.addNode(550, 210, 4);
        
        this.addEdge(node8.id, node5.id, 1);
        this.addEdge(node8.id, node7.id, 1);
        this.addEdge(node9.id, node3.id, 1);
        this.addEdge(node9.id, node4.id, 1);
        
        const node1 = this.addNode(200, 290, 1);
        const node2 = this.addNode(300, 290, 2);
        this.addEdge(node5.id, node1.id, 1);
        this.addEdge(node5.id, node2.id, 1);
    }
    
    loadBalancedTree() {
        this.switchMode('tree');
        const root = this.addNode(400, 50, 'D');
        this.treeRoot = root;
        
        const nodeB = this.addNode(300, 130, 'B');
        const nodeF = this.addNode(500, 130, 'F');
        this.addEdge(root.id, nodeB.id, 1);
        this.addEdge(root.id, nodeF.id, 1);
        
        const nodeA = this.addNode(250, 210, 'A');
        const nodeC = this.addNode(350, 210, 'C');
        const nodeE = this.addNode(450, 210, 'E');
        const nodeG = this.addNode(550, 210, 'G');
        
        this.addEdge(nodeB.id, nodeA.id, 1);
        this.addEdge(nodeB.id, nodeC.id, 1);
        this.addEdge(nodeF.id, nodeE.id, 1);
        this.addEdge(nodeF.id, nodeG.id, 1);
    }
    
    // 알고리즘 구현
    async runDFS() {
        const startNodeId = Array.from(this.nodes.keys())[0];
        if (!startNodeId) return;
        
        const visited = new Set();
        const stack = [startNodeId];
        const steps = [];
        
        this.algorithmStepsEl.innerHTML = '<div class="algorithm-title">깊이 우선 탐색 (DFS)</div>';
        this.algorithmExplanationEl.textContent = '스택을 사용하여 깊이를 우선으로 탐색합니다.';
        
        while (stack.length > 0 && this.algorithmRunning) {
            const currentNodeId = stack.pop();
            
            if (!visited.has(currentNodeId)) {
                visited.add(currentNodeId);
                const currentNode = this.nodes.get(currentNodeId);
                
                // 현재 노드 하이라이트
                currentNode.element.classList.add('current');
                steps.push(`방문: 노드 ${currentNode.value}`);
                
                this.updateAlgorithmSteps(steps);
                
                await this.sleep(this.animationSpeed);
                
                if (!this.algorithmRunning) break;
                
                // 방문됨으로 표시
                currentNode.element.classList.remove('current');
                currentNode.element.classList.add('visited');
                
                // 인접한 노드들을 스택에 추가
                const neighbors = this.getNeighbors(currentNodeId);
                for (const neighborId of neighbors.reverse()) { // 역순으로 추가
                    if (!visited.has(neighborId)) {
                        stack.push(neighborId);
                    }
                }
            }
        }
        
        this.algorithmExplanationEl.textContent = 'DFS 탐색이 완료되었습니다.';
        this.stopAlgorithm();
    }
    
    async runBFS() {
        const startNodeId = Array.from(this.nodes.keys())[0];
        if (!startNodeId) return;
        
        const visited = new Set();
        const queue = [startNodeId];
        const steps = [];
        
        this.algorithmStepsEl.innerHTML = '<div class="algorithm-title">너비 우선 탐색 (BFS)</div>';
        this.algorithmExplanationEl.textContent = '큐를 사용하여 너비를 우선으로 탐색합니다.';
        
        visited.add(startNodeId);
        
        while (queue.length > 0 && this.algorithmRunning) {
            const currentNodeId = queue.shift();
            const currentNode = this.nodes.get(currentNodeId);
            
            // 현재 노드 하이라이트
            currentNode.element.classList.add('current');
            steps.push(`방문: 노드 ${currentNode.value}`);
            
            this.updateAlgorithmSteps(steps);
            
            await this.sleep(this.animationSpeed);
            
            if (!this.algorithmRunning) break;
            
            // 방문됨으로 표시
            currentNode.element.classList.remove('current');
            currentNode.element.classList.add('visited');
            
            // 인접한 노드들을 큐에 추가
            const neighbors = this.getNeighbors(currentNodeId);
            for (const neighborId of neighbors) {
                if (!visited.has(neighborId)) {
                    visited.add(neighborId);
                    queue.push(neighborId);
                }
            }
        }
        
        this.algorithmExplanationEl.textContent = 'BFS 탐색이 완료되었습니다.';
        this.stopAlgorithm();
    }
    
    async runDijkstra() {
        const startNodeId = Array.from(this.nodes.keys())[0];
        if (!startNodeId) return;
        
        const distances = new Map();
        const visited = new Set();
        const previous = new Map();
        const steps = [];
        
        // 초기화
        for (const nodeId of this.nodes.keys()) {
            distances.set(nodeId, nodeId === startNodeId ? 0 : Infinity);
            previous.set(nodeId, null);
        }
        
        this.algorithmStepsEl.innerHTML = '<div class="algorithm-title">다익스트라 최단경로 알고리즘</div>';
        this.algorithmExplanationEl.textContent = '시작 노드로부터 모든 노드까지의 최단거리를 구합니다.';
        
        while (visited.size < this.nodes.size && this.algorithmRunning) {
            // 가장 가까운 미방문 노드 선택
            let currentNodeId = null;
            let minDistance = Infinity;
            
            for (const [nodeId, distance] of distances) {
                if (!visited.has(nodeId) && distance < minDistance) {
                    minDistance = distance;
                    currentNodeId = nodeId;
                }
            }
            
            if (!currentNodeId || minDistance === Infinity) break;
            
            visited.add(currentNodeId);
            const currentNode = this.nodes.get(currentNodeId);
            
            // 현재 노드 하이라이트
            currentNode.element.classList.add('current');
            steps.push(`노드 ${currentNode.value}: 거리 ${distances.get(currentNodeId)}`);
            
            this.updateAlgorithmSteps(steps);
            
            await this.sleep(this.animationSpeed);
            
            if (!this.algorithmRunning) break;
            
            // 방문됨으로 표시
            currentNode.element.classList.remove('current');
            currentNode.element.classList.add('visited');
            
            // 인접 노드들의 거리 업데이트
            const neighbors = this.getNeighborsWithWeights(currentNodeId);
            for (const { nodeId: neighborId, weight } of neighbors) {
                if (!visited.has(neighborId)) {
                    const newDistance = distances.get(currentNodeId) + weight;
                    if (newDistance < distances.get(neighborId)) {
                        distances.set(neighborId, newDistance);
                        previous.set(neighborId, currentNodeId);
                    }
                }
            }
        }
        
        this.algorithmExplanationEl.textContent = '다익스트라 알고리즘이 완료되었습니다.';
        this.stopAlgorithm();
    }
    
    async runPreorderTraversal() {
        if (!this.treeRoot) return;
        
        const steps = [];
        this.algorithmStepsEl.innerHTML = '<div class="algorithm-title">전위 순회 (Preorder)</div>';
        this.algorithmExplanationEl.textContent = '루트 → 왼쪽 서브트리 → 오른쪽 서브트리 순으로 방문합니다.';
        
        await this.preorderHelper(this.treeRoot, steps);
        
        this.algorithmExplanationEl.textContent = '전위 순회가 완료되었습니다.';
        this.stopAlgorithm();
    }
    
    async preorderHelper(node, steps) {
        if (!node || !this.algorithmRunning) return;
        
        // 노드 방문
        node.element.classList.add('current');
        steps.push(`방문: ${node.value}`);
        this.updateAlgorithmSteps(steps);
        
        await this.sleep(this.animationSpeed);
        
        if (!this.algorithmRunning) return;
        
        node.element.classList.remove('current');
        node.element.classList.add('visited');
        
        // 자식 노드들 방문
        for (const child of node.children) {
            await this.preorderHelper(child, steps);
        }
    }
    
    async runInorderTraversal() {
        if (!this.treeRoot) return;
        
        const steps = [];
        this.algorithmStepsEl.innerHTML = '<div class="algorithm-title">중위 순회 (Inorder)</div>';
        this.algorithmExplanationEl.textContent = '왼쪽 서브트리 → 루트 → 오른쪽 서브트리 순으로 방문합니다.';
        
        await this.inorderHelper(this.treeRoot, steps);
        
        this.algorithmExplanationEl.textContent = '중위 순회가 완료되었습니다.';
        this.stopAlgorithm();
    }
    
    async inorderHelper(node, steps) {
        if (!node || !this.algorithmRunning) return;
        
        // 왼쪽 자식 방문
        if (node.children[0]) {
            await this.inorderHelper(node.children[0], steps);
        }
        
        if (!this.algorithmRunning) return;
        
        // 현재 노드 방문
        node.element.classList.add('current');
        steps.push(`방문: ${node.value}`);
        this.updateAlgorithmSteps(steps);
        
        await this.sleep(this.animationSpeed);
        
        if (!this.algorithmRunning) return;
        
        node.element.classList.remove('current');
        node.element.classList.add('visited');
        
        // 오른쪽 자식 방문
        if (node.children[1]) {
            await this.inorderHelper(node.children[1], steps);
        }
    }
    
    async runPostorderTraversal() {
        if (!this.treeRoot) return;
        
        const steps = [];
        this.algorithmStepsEl.innerHTML = '<div class="algorithm-title">후위 순회 (Postorder)</div>';
        this.algorithmExplanationEl.textContent = '왼쪽 서브트리 → 오른쪽 서브트리 → 루트 순으로 방문합니다.';
        
        await this.postorderHelper(this.treeRoot, steps);
        
        this.algorithmExplanationEl.textContent = '후위 순회가 완료되었습니다.';
        this.stopAlgorithm();
    }
    
    async postorderHelper(node, steps) {
        if (!node || !this.algorithmRunning) return;
        
        // 모든 자식들 먼저 방문
        for (const child of node.children) {
            await this.postorderHelper(child, steps);
            if (!this.algorithmRunning) return;
        }
        
        // 현재 노드 방문
        node.element.classList.add('current');
        steps.push(`방문: ${node.value}`);
        this.updateAlgorithmSteps(steps);
        
        await this.sleep(this.animationSpeed);
        
        if (!this.algorithmRunning) return;
        
        node.element.classList.remove('current');
        node.element.classList.add('visited');
    }
    
    async calculateTreeHeightAnimation() {
        if (!this.treeRoot) return;
        
        this.algorithmStepsEl.innerHTML = '<div class="algorithm-title">트리 높이 계산</div>';
        this.algorithmExplanationEl.textContent = '각 노드의 높이를 계산하여 트리의 전체 높이를 구합니다.';
        
        const height = await this.calculateNodeHeight(this.treeRoot);
        
        this.algorithmExplanationEl.textContent = `트리의 높이는 ${height}입니다.`;
        this.stopAlgorithm();
    }
    
    async calculateNodeHeight(node) {
        if (!node || !this.algorithmRunning) return 0;
        
        node.element.classList.add('current');
        await this.sleep(this.animationSpeed);
        
        if (!this.algorithmRunning) return 0;
        
        let maxChildHeight = 0;
        
        for (const child of node.children) {
            const childHeight = await this.calculateNodeHeight(child);
            maxChildHeight = Math.max(maxChildHeight, childHeight);
        }
        
        const nodeHeight = maxChildHeight + 1;
        
        // 높이 정보를 노드에 표시
        const heightText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        heightText.setAttribute('x', node.x);
        heightText.setAttribute('y', node.y - 30);
        heightText.setAttribute('text-anchor', 'middle');
        heightText.setAttribute('fill', '#e53e3e');
        heightText.setAttribute('font-size', '12');
        heightText.textContent = `h=${nodeHeight}`;
        node.element.parentNode.appendChild(heightText);
        
        node.element.classList.remove('current');
        node.element.classList.add('visited');
        
        return nodeHeight;
    }
    
    getNeighbors(nodeId) {
        const neighbors = [];
        
        for (const edge of this.edges.values()) {
            if (edge.source === nodeId) {
                neighbors.push(edge.target);
            } else if (!this.isDirected && edge.target === nodeId) {
                neighbors.push(edge.source);
            }
        }
        
        return neighbors;
    }
    
    getNeighborsWithWeights(nodeId) {
        const neighbors = [];
        
        for (const edge of this.edges.values()) {
            if (edge.source === nodeId) {
                neighbors.push({ nodeId: edge.target, weight: edge.weight });
            } else if (!this.isDirected && edge.target === nodeId) {
                neighbors.push({ nodeId: edge.source, weight: edge.weight });
            }
        }
        
        return neighbors;
    }
    
    updateAlgorithmSteps(steps) {
        const stepsHtml = steps.map(step => `<div class="algorithm-step">${step}</div>`).join('');
        this.algorithmStepsEl.innerHTML = this.algorithmStepsEl.innerHTML.split('</div>')[0] + '</div>' + stepsHtml;
        
        // 마지막 단계로 스크롤
        this.algorithmStepsEl.scrollTop = this.algorithmStepsEl.scrollHeight;
    }
    
    sleep(ms) {
        return new Promise(resolve => {
            this.animationTimer = setTimeout(resolve, ms);
        });
    }
}

// 애플리케이션 초기화
document.addEventListener('DOMContentLoaded', () => {
    window.visualizer = new GraphTreeVisualizer();
});