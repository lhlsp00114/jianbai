import type { GraphNode, useVueFlow } from "@vue-flow/core";
import { fitGroupBounds, getSelectionRoots } from "./selectionNodes";

export type ArrangeSelectionMode = "horizontal" | "vertical" | "grid";

export function getArrangeTargets(selection: GraphNode[], nodes: GraphNode[]) {
  const roots = getSelectionRoots(selection, nodes);
  const [root] = roots;
  if (roots.length === 1 && root?.type === "canvasGroup") {
    return nodes.filter(node => node.parentNode === root.id && !node.hidden);
  }
  return roots;
}

export function arrangeSelection(flow: ReturnType<typeof useVueFlow>, selection: GraphNode[], mode: ArrangeSelectionMode) {
  const nodes = flow.getNodes.value;
  const targets = getArrangeTargets(selection, nodes);
  if (targets.length < 2) return;
  const byId = new Map(nodes.map(node => [node.id, node]));
  const affected = new Set<GraphNode>();
  const items = targets.map(node => {
    if (byId.get(node.id) !== node) throw new Error("节点已变化，请重新选择后整理");
    if (node.draggable === false) throw new Error(`节点 ${node.id} 不允许移动`);
    const { width, height } = node.dimensions;
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      throw new Error(`节点 ${node.id} 尚未完成尺寸测量，请等待节点显示后重试`);
    }
    const position = { ...node.position };
    const parentPosition = { x: 0, y: 0 };
    const visited = new Set([node.id]);
    let parentId = node.parentNode;
    while (parentId) {
      const parent = byId.get(parentId);
      if (!parent || visited.has(parentId)) throw new Error(`节点 ${node.id} 的分组关系无效`);
      visited.add(parentId);
      parentPosition.x += parent.position.x;
      parentPosition.y += parent.position.y;
      if (parent.type === "canvasGroup") affected.add(parent);
      parentId = parent.parentNode;
    }
    position.x += parentPosition.x;
    position.y += parentPosition.y;
    if (!Number.isFinite(position.x) || !Number.isFinite(position.y)) throw new Error(`节点 ${node.id} 的位置无效`);
    let cardTop = 0;
    let cardHeight = height;
    if (node.type === "remote-imageNode" || node.type === "remote-imageGenerationNode") {
      const element = flow.vueFlowRef.value?.querySelector<HTMLElement>(`.vue-flow__node[data-id="${CSS.escape(node.id)}"]`);
      const card = element?.querySelector<HTMLElement>(".nodeSkeleton > .cardContainer");
      if (element && card && card.offsetHeight) {
        cardTop = (card.getBoundingClientRect().top - element.getBoundingClientRect().top) / flow.viewport.value.zoom;
        cardHeight = card.getBoundingClientRect().height / flow.viewport.value.zoom;
      }
    }
    position.y += cardTop;
    return { node, position, parentPosition, cardTop, cardHeight };
  });
  items.sort((a, b) => mode === "horizontal"
    ? a.position.x - b.position.x || a.position.y - b.position.y
    : a.position.y - b.position.y || a.position.x - b.position.x);
  const origin = { x: Math.min(...items.map(item => item.position.x)), y: Math.min(...items.map(item => item.position.y)) };
  const columns = mode === "horizontal" ? items.length : mode === "vertical" ? 1 : Math.ceil(Math.sqrt(items.length));
  const columnWidths = Array<number>(columns).fill(0);
  const rowHeights = Array<number>(Math.ceil(items.length / columns)).fill(0);
  items.forEach(({ node, cardHeight }, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    columnWidths[column] = Math.max(columnWidths[column]!, node.dimensions.width);
    rowHeights[row] = Math.max(rowHeights[row]!, cardHeight);
  });
  let x = origin.x;
  const columnPositions = columnWidths.map(width => {
    const position = x;
    x += width + 24;
    return position;
  });
  let y = origin.y;
  const rowPositions = rowHeights.map(height => {
    const position = y;
    y += height + 24;
    return position;
  });
  const positions = items.map(({ node, parentPosition, cardTop, cardHeight }, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    const position = {
      x: columnPositions[column]! + (mode === "vertical" ? (columnWidths[column]! - node.dimensions.width) / 2 : 0) - parentPosition.x,
      y: rowPositions[row]! + (mode === "horizontal" ? (rowHeights[row]! - cardHeight) / 2 : 0) - cardTop - parentPosition.y,
    };
    if (!Number.isFinite(position.x) || !Number.isFinite(position.y)) throw new Error(`节点 ${node.id} 的排列位置无效`);
    return { node, position };
  });
  positions.forEach(({ node, position }) => { node.position = position; });
  // ACT: 整理只贴合原分组边界，不执行拖动结束时按相交关系重新归组。
  fitGroupBounds(nodes, affected);
}
