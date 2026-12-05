import { pumpDemoState, simulatePump } from '/packages/runtime/studio/process/demo.mjs';

import { demoActionNames as actionLabels } from '/packages/runtime/studio/process/behaviors.mjs';

export const ProcessPumpPanel = {
  props: { project: Object, pumpId: String },
  emits: ['update:pumpId', 'feedback'],
  setup(props, { emit }) {
    const dialog = Vue.ref(null);
    const pending = Vue.ref('');
    const message = Vue.ref('');
    const status = Vue.computed(() => pumpDemoState(props.project, props.pumpId));
    Vue.watch(() => props.pumpId, id => {
      pending.value = '';
      message.value = '';
      if (id && status.value && !dialog.value.open) dialog.value.showModal();
      else if (!id && dialog.value.open) dialog.value.close();
    }, {flush: 'post'});
    function confirm() {
      if (!pending.value) return;
      const action = pending.value;
      pending.value = '';
      try {
        const next = simulatePump(Vue.toRaw(props.project), props.pumpId, action);
        emit('feedback', next);
        message.value = '演示反馈已更新';
      } catch (error) {
        message.value = error.message;
      }
    }
    return { dialog, pending, message, status, actionLabels, confirm };
  },
  template: `<dialog ref="dialog" class="process-pump-panel" :aria-label="status?.pump.kind==='blower'?'鼓风机操作面板':'潜水泵操作面板'"
    @close="$emit('update:pumpId', '')" @keydown.stop>
    <template v-if="status">
      <div class="pump-panel-heading">
        <div><span>本地演示</span><h2>{{status.pump.id}}</h2><p>{{status.pump.title}}</p></div>
        <button @click="dialog.close()">关闭面板</button>
      </div>
      <dl class="pump-feedback">
        <dt>设备状态</dt><dd :data-state="status.state">{{status.state}}</dd>
        <template v-if="status.fields.includes('run')"><dt>运行反馈</dt><dd>{{status.run}}</dd></template>
        <template v-if="status.fields.includes('fault')"><dt>故障反馈</dt><dd>{{status.fault}}</dd></template>
      </dl>
      <p v-for="problem in status.problems" :key="problem" class="pump-note">{{problem}}</p>
      <div v-if="pending" class="pump-confirm" aria-label="确认演示操作">
        <p>确认对 {{status.pump.id}} 执行「{{actionLabels[pending]}}」？</p>
        <button @click="pending=''">取消预选</button>
        <button class="primary" data-demo-confirm :disabled="!status.actions.includes(pending)" @click="confirm">确认{{actionLabels[pending]}}</button>
      </div>
      <div v-else class="pump-actions">
        <button v-for="action in ['start','stop','reset'].filter(action=>status.configuredActions.includes(action))" :key="action" :data-demo-action="action" :disabled="!status.actions.includes(action)" @click="pending=action">{{actionLabels[action]}}</button>
        <details v-if="status.actions.length">
          <summary>工况演练</summary>
          <button v-for="action in status.actions.filter(a=>['fault','invalidate','restore'].includes(a))" :key="action" :data-demo-action="action" @click="pending=action">{{actionLabels[action]}}</button>
        </details>
      </div>
      <p v-if="message" class="pump-note" aria-live="polite">{{message}}</p>
    </template>
  </dialog>`
};
