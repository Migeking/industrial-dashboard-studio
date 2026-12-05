import {
  fitScreenPanelRect,
  newScreenPanelControl,
  placeScreenPanelControl,
  screenPanelCanvasDraft,
  screenPanelCanvasSizeValid,
  screenPanelControlLabels,
  screenPanelRectStyle,
} from "../../../packages/runtime/studio/screen-controls.mjs";

const panelControlDragType = "application/x-studio-panel-control";

export const ScreenPanelDesigner = {
  props: ["custom", "deviceTitle"],
  emits: ["apply", "close"],
  setup(props, { emit }) {
    const dialog = Vue.ref(null), board = Vue.ref(null);
    const draft = Vue.ref(screenPanelCanvasDraft(props.custom));
    const selectedId = Vue.ref(draft.value.items[0]?.id || "");
    const selected = Vue.computed(() => draft.value.items.find(row => row.id === selectedId.value));
    const geometryFields = { x: "X", y: "Y", width: "宽度", height: "高度" };
    let gesture;

    function updateRow(id, patch) {
      draft.value.items = draft.value.items.map(row => row.id === id ? { ...row, ...patch } : row);
    }
    function addControl(type, point) {
      if (!Object.hasOwn(screenPanelControlLabels, type) || draft.value.items.length >= 16) return;
      const row = newScreenPanelControl(type, crypto.randomUUID());
      draft.value = placeScreenPanelControl(draft.value, row, point);
      selectedId.value = row.id;
    }
    function beginDrag(event, type) {
      event.dataTransfer.effectAllowed = "copy";
      event.dataTransfer.setData(panelControlDragType, type);
    }
    function dropControl(event) {
      const type = event.dataTransfer.getData(panelControlDragType);
      const bounds = board.value.getBoundingClientRect();
      const { width, height } = draft.value.canvas;
      addControl(type, { x: (event.clientX - bounds.left) * width / bounds.width,
        y: (event.clientY - bounds.top) * height / bounds.height });
    }
    function startPointer(event, row, resizing = false) {
      if (event.button !== 0 || gesture) return;
      const bounds = board.value.getBoundingClientRect();
      selectedId.value = row.id;
      gesture = { id: row.id, pointer: event.pointerId, type: row.type, resizing, rect: { ...row.rect },
        startX: event.clientX, startY: event.clientY,
        sx: draft.value.canvas.width / bounds.width, sy: draft.value.canvas.height / bounds.height };
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    function movePointer(event) {
      if (gesture?.pointer !== event.pointerId) return;
      const { rect, sx, sy, startX, startY, resizing, type, id } = gesture;
      const canvas = draft.value.canvas;
      const dx = Math.round((event.clientX - startX) * sx / 4) * 4;
      const dy = Math.round((event.clientY - startY) * sy / 4) * 4;
      const next = resizing ? { ...rect, width: Math.min(canvas.width - rect.x, rect.width + dx),
        height: Math.min(canvas.height - rect.y, rect.height + dy) }
        : { ...rect, x: rect.x + dx, y: rect.y + dy };
      updateRow(id, { rect: fitScreenPanelRect(next, canvas, type) });
    }
    function finishPointer(event, cancel = false) {
      if (gesture?.pointer !== event.pointerId) return;
      if (cancel) updateRow(gesture.id, { rect: gesture.rect });
      gesture = undefined;
    }
    function setGeometry(key, event) {
      const row = selected.value, value = event.target.valueAsNumber;
      if (Number.isFinite(value)) updateRow(row.id, {
        rect: fitScreenPanelRect({ ...row.rect, [key]: value }, draft.value.canvas, row.type),
      });
      event.target.value = selected.value.rect[key];
    }
    function setCanvasSize(key, event) {
      const canvas = { ...draft.value.canvas, [key]: event.target.valueAsNumber };
      if (screenPanelCanvasSizeValid(canvas)) {
        draft.value.canvas = canvas;
        draft.value.items = draft.value.items.map(row => ({
          ...row, rect: fitScreenPanelRect(row.rect, canvas, row.type),
        }));
      }
      event.target.value = draft.value.canvas[key];
    }
    function renameControl(event) {
      const value = event.target.value.trim();
      if (value) updateRow(selectedId.value, { label: value });
      event.target.value = selected.value.label;
    }
    function removeControl(id) {
      draft.value.items = draft.value.items.filter(row => row.id !== id);
      if (selectedId.value === id) selectedId.value = draft.value.items[0]?.id || "";
    }
    function moveWithKeyboard(event, row) {
      if (event.target !== event.currentTarget) return;
      if (event.key === "Delete") {
        event.preventDefault();
        removeControl(row.id);
        return;
      }
      const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (!arrow) return;
      event.preventDefault();
      const step = event.shiftKey ? 12 : 4;
      const { x, y } = row.rect;
      updateRow(row.id, { rect: fitScreenPanelRect({ ...row.rect, x: x + arrow[0] * step,
        y: y + arrow[1] * step }, draft.value.canvas, row.type) });
    }
    Vue.onMounted(() => dialog.value.showModal());
    return { dialog, board, draft, selected, selectedId, geometryFields,
      labels: screenPanelControlLabels, rectStyle: screenPanelRectStyle,
      addControl, beginDrag, dropControl, startPointer, movePointer, finishPointer,
      setGeometry, setCanvasSize, renameControl, removeControl, moveWithKeyboard };
  },
  template: `<teleport to="body">
    <dialog ref="dialog" class="panel-designer-dialog" aria-labelledby="panel-designer-heading"
      @cancel.prevent="$emit('close')" @keydown.stop
      @pointermove="movePointer" @pointerup="finishPointer($event)" @pointercancel="finishPointer($event,true)">
      <header class="panel-designer-header">
        <div><h2 id="panel-designer-heading">面板画布</h2><span>{{deviceTitle}}</span></div>
        <button type="button" aria-label="关闭面板画布" @click="$emit('close')">×</button>
      </header>
      <div class="panel-designer-workspace">
        <aside class="panel-designer-tools" aria-label="面板控件">
          <h3>控件</h3>
          <button v-for="(label,type) in labels" :key="type" type="button" :data-panel-tool="type"
            :draggable="draft.items.length<16" :disabled="draft.items.length>=16"
            @dragstart="beginDrag($event,type)" @click="addControl(type)">{{label}}</button>
          <p>拖到画布，或点击添加。</p>
        </aside>
        <div class="panel-designer-viewport">
          <div class="panel-designer-dimensions">{{draft.canvas.width}} × {{draft.canvas.height}} px</div>
          <div ref="board" class="panel-designer-board" aria-label="面板控件画布"
            :style="{maxWidth: draft.canvas.width+'px', aspectRatio: draft.canvas.width+' / '+draft.canvas.height}"
            @dragover.prevent @drop.prevent="dropControl">
            <p v-if="!draft.items.length" class="panel-designer-empty">把控件拖到这里。</p>
            <article v-for="row in draft.items" :key="row.id" tabindex="0" :aria-label="row.label"
              class="panel-designer-item" :class="{'is-selected':selectedId===row.id}" :data-control="row.type"
              :data-panel-row="row.id" :style="rectStyle(row.rect,draft.canvas)" @focus="selectedId=row.id"
              @pointerdown.stop.prevent="startPointer($event,row)" @keydown="moveWithKeyboard($event,row)">
              <div class="panel-designer-item-content">
                <b>{{row.label}}</b>
                <span v-if="row.type==='read'">—</span>
                <span v-if="row.type==='status'">●　—</span>
                <template v-if="row.type==='setpoint'"><span>回读 —</span><div class="panel-designer-setpoint"><span>给定值</span><span>预选</span></div></template>
              </div>
              <button v-if="selectedId===row.id" type="button" class="panel-designer-resize" aria-label="调整控件尺寸"
                @pointerdown.stop.prevent="startPointer($event,row,true)"></button>
            </article>
          </div>
        </div>
        <aside class="panel-designer-properties" aria-label="面板尺寸与选中控件">
          <h3>画布尺寸</h3>
          <div class="panel-designer-fields">
            <label>宽度<input type="number" aria-label="画布宽度" min="320" max="960" :value="draft.canvas.width" @change="setCanvasSize('width',$event)"></label>
            <label>高度<input type="number" aria-label="画布高度" min="180" max="3000" :value="draft.canvas.height" @change="setCanvasSize('height',$event)"></label>
          </div>
          <h3>选中控件</h3>
          <template v-if="selected">
            <label>当前控件<select aria-label="当前控件" v-model="selectedId">
              <option v-for="(row,index) in draft.items" :key="row.id" :value="row.id">{{index+1}}. {{row.label}}</option>
            </select></label>
            <label>名称<input aria-label="画布控件名称" maxlength="64" :value="selected.label" @change="renameControl"></label>
            <div class="panel-designer-fields">
              <label v-for="(label,key) in geometryFields" :key="key">{{label}}
                <input type="number" :aria-label="'控件'+label" :value="selected.rect[key]" @change="setGeometry(key,$event)">
              </label>
            </div>
            <button type="button" @click="removeControl(selectedId)">删除控件</button>
          </template>
          <p v-else>选择一个控件调整位置和大小。</p>
        </aside>
      </div>
      <footer class="panel-designer-footer">
        <button type="button" @click="$emit('close')">取消</button>
        <button type="button" class="primary" @click="$emit('apply',draft)">应用画布布局</button>
      </footer>
    </dialog>
  </teleport>`,
};
