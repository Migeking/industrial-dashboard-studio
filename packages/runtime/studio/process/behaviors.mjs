export const demoActions = ['start','stop','reset','fault','invalidate','restore'];
export const demoActionNames = {
  start:'启动',stop:'停止',reset:'故障复位',fault:'注入故障',
  invalidate:'模拟数据失效',restore:'恢复数据质量',
};
export const feedbackFields = ['run','fault'];
export const states = ['运行','停止','故障','未知'];

export function panelConfiguration(object) {
  if (!object || !['pump','blower'].includes(object.kind)) return null;
  if (object.behavior?.panel) return object.behavior.panel;
  return object.kind==='pump' ? {openOnClick:true, fields:feedbackFields, actions:demoActions} : null;
}

export function validateBehavior(object) {
  const config = object.behavior;
  if (config === undefined) return;
  if (!config || typeof config!=='object' || Array.isArray(config) ||
      Object.keys(config).some(key=>!['panel','labels'].includes(key))) throw Error('设备行为配置无效');
  if (config.labels !== undefined) {
    if (!object.slots.run || !config.labels || typeof config.labels!=='object' || Array.isArray(config.labels) ||
        Object.entries(config.labels).some(([state,label])=>!states.includes(state) || typeof label!=='string' || !label.trim() || Array.from(label).length>12)) {
      throw Error('状态文字须引用运行、停止、故障或未知');
    }
  }
  if (config.panel !== undefined) {
    const panel = config.panel;
    const choices = (value,allowed) => Array.isArray(value) && new Set(value).size===value.length && value.every(item=>allowed.includes(item));
    if (!['pump','blower'].includes(object.kind) || !panel || typeof panel.openOnClick!=='boolean' ||
        Object.keys(panel).some(key=>!['openOnClick','fields','actions'].includes(key)) ||
        !choices(panel.fields,feedbackFields) || !choices(panel.actions,demoActions)) throw Error('实例操作面板配置无效');
  }
}
