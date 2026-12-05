import { ProcessStage } from '/packages/components/studio/process-stage.mjs';
import { processIssues } from '/packages/runtime/studio/process/diagnostics.mjs';
import { ProcessPumpPanel } from '/process-pump-panel.mjs';

import { panelConfiguration } from '/packages/runtime/studio/process/behaviors.mjs';

const { computed, createApp, onMounted, nextTick, ref, shallowRef, watch } = Vue;
const snapshot = JSON.parse(document.getElementById('process-snapshot').textContent);
createApp({
  components: { ProcessPumpPanel },
  setup() {
    const project = shallowRef(snapshot);
    const view = ref('depth');
    const stageHost = ref(null);
    const pumpId = ref('');
    const renderReady = ref(false);
    const notice = ref('已载入离线演示');
    const screenProblems = ref([]);
    const problems = computed(() => [
      ...processIssues(project.value.process).filter(issue => issue.severity !== 'info'),
      ...screenProblems.value,
    ]);
    let stage;
    function draw() {
      stage.setProject(project.value, view.value, '', false, true);
      stage.fit();
    }
    function applyFeedback(next) {
      project.value = next;
      notice.value = '演示反馈已更新';
      draw();
    }
    onMounted(async () => {
      stage = new ProcessStage(stageHost.value, (event, value) => {
        if (event === 'select' && panelConfiguration(project.value.process.objects.find(object => object.id === value))?.openOnClick) {
          pumpId.value = value;
        }
        if (event === 'issues') screenProblems.value = value;
      });
      draw();
      await nextTick();
      requestAnimationFrame(() => {
        stage.checkDrawing();
        renderReady.value = true;
      });
    });
    watch(view, draw);
    return { stageHost, project, view, pumpId, problems, renderReady, notice, applyFeedback };
  },
}).mount('#app');
