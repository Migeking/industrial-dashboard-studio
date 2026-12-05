const {computed,onMounted,onUnmounted,ref,watch}=Vue;
const active=session=>['discussing','rendering'].includes(session?.status);

export const ProcessDiscussionPanel={
  props:{projectId:String,dirty:Boolean,viewing:Boolean},
  emits:['preview','applied'],
  setup(props,{emit}){
    const session=ref(null), message=ref(''), error=ref(''), pending=ref(false);
    const model=ref(localStorage.getItem('water-process-agent-model')||'');
    let timer, requestGeneration=0;
    const busy=computed(()=>pending.value||active(session.value));
    const appendPath=(action,parameters={})=>'/api/process-discussion/'+action+'?'+new URLSearchParams({
      project:props.projectId,...parameters,
    });
    async function request(action,data,parameters){
      const response=await fetch(appendPath(action,parameters),data===undefined?{}:{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),
      });
      const result=await response.json();
      if(!response.ok)throw Error(result.error||'操作失败');
      return result;
    }
    function schedule(){
      clearTimeout(timer);
      if(active(session.value))timer=setTimeout(refresh,900);
    }
    async function refresh(){
      if(!props.projectId)return;
      const generation=++requestGeneration;
      try{
        const next=await request('status');
        if(generation===requestGeneration)session.value=next;
      }
      catch(e){error.value=e.message;}
      schedule();
    }
    async function act(action,extra={}){
      if(pending.value)return;
      ++requestGeneration;
      pending.value=true;
      error.value='';
      try{
        const result=await request(action,{sessionId:session.value?.id,...extra});
        if(action==='apply'||action==='undo'){
          emit('applied',result.project,action);
          if(result.session)session.value=result.session;
          else await refresh();
        }else{
          session.value=result;
          if(action==='restart')emit('preview',null);
        }
        if(action==='message'&&session.value.status==='discussing'){
          localStorage.setItem('water-process-agent-model',model.value);
          message.value='';
        }
      }catch(e){error.value=e.message;}
      finally{pending.value=false;schedule();}
    }
    async function preview(){
      if(props.viewing){emit('preview',null);return;}
      try{emit('preview',await request('preview',undefined,{ticket:session.value.preview.id}));}
      catch(e){error.value=e.message;}
    }
    const artifact=(name)=>appendPath('artifact',{ticket:session.value.preview.id,name});
    const interactive=()=>'/process-view?'+new URLSearchParams({project:props.projectId,ticket:session.value.preview.id});
    function send(){if(message.value.trim()&&model.value.trim())void act('message',{message:message.value,model:model.value.trim()});}
    watch(()=>props.projectId,refresh);
    watch(()=>session.value?.preview?.id, async next=>{
      if(!props.viewing||!next)return;
      try{
        const draft=await request('preview',undefined,{ticket:next});
        if(props.viewing&&session.value?.preview?.id===next)emit('preview',draft);
      }catch(e){error.value=e.message;}
    });
    onMounted(refresh);
    onUnmounted(()=>clearTimeout(timer));
    return {session,message,error,pending,model,busy,act,preview,send,artifact,interactive,active};
  },
  template:`
  <section class="process-discussion" aria-label="生成式对话">
    <h2>生成式对话</h2>
    <p v-if="!projectId">先保存工程，再开始这张画面的任务。</p>
    <button v-else-if="!session" class="primary" :disabled="pending||dirty" @click="act('open')">开始对话任务</button>
    <template v-else>
      <ol class="discussion-messages" aria-label="任务记录">
        <li v-for="entry in session.messages" :key="entry.id" :data-role="entry.role">
          <b>{{{user:'你',assistant:'Agent',system:'工程'}[entry.role]}}</b><p>{{entry.text}}</p>
          <ul v-if="entry.questions?.length"><li v-for="question in entry.questions" :key="question">{{question}}</li></ul>
        </li>
      </ol>
      <template v-if="!session.applied">
        <label>模型<input v-model="model" aria-label="对话 Agent 模型" placeholder="provider/model"></label>
        <label>画面要求<textarea v-model="message" aria-label="对话消息" rows="3" placeholder="描述设备、反馈和画面应该如何响应"></textarea></label>
        <button @click="send" :disabled="busy||!message.trim()||!model.trim()">发送讨论</button>
        <button v-if="active(session)" :disabled="pending" @click="act('cancel')">取消本轮</button>
        <p v-if="active(session)" role="status">{{session.status==='discussing'?'正在讨论':'正在渲染并实测行为'}}</p>
      </template>
      <section v-if="session.proposal" class="discussion-card" aria-label="待确认方案">
        <strong>待确认的行为方案</strong><p>{{session.proposal.summary}}</p>
        <details><summary>{{session.proposal.operations.length}} 项命令 · {{session.proposal.cases.length}} 个验收用例</summary>
          <pre>{{JSON.stringify({operations:session.proposal.operations,cases:session.proposal.cases},null,2)}}</pre>
        </details>
        <button class="primary" :disabled="busy" @click="act('generate',{proposalId:session.proposal.id})">确认方案并生成预演</button>
        <button :disabled="busy" @click="act('discard-proposal',{proposalId:session.proposal.id})">放弃本轮方案</button>
      </section>
      <section v-if="session.preview" class="discussion-card" aria-label="当前草稿验证">
        <strong>{{session.preview.passed?'双视图与行为检查通过':'草稿有待修正的问题'}}</strong>
        <p v-if="session.stale&&!session.applied">已保存工程有新版本。本预演可查看，请基于新版本开启任务后再应用。</p>
        <p><a :href="artifact('plan.png')" target="_blank" rel="noopener">2D 截图</a> ·
          <a :href="artifact('depth.png')" target="_blank" rel="noopener">2.5D 截图</a> ·
          <a :href="interactive()" target="_blank" rel="noopener">交互预演</a></p>
        <ul v-if="session.preview.behavior.length" class="discussion-cases">
          <li v-for="(item,index) in session.preview.behavior" :key="index">{{item.passed?'通过':'未通过'}} · {{item.name}}</li>
        </ul>
        <details><summary>累计变更与验收详情</summary><pre>{{JSON.stringify({operations:session.preview.accumulated,behavior:session.preview.behavior,reports:session.preview.reports},null,2)}}</pre></details>
        <button :disabled="busy" @click="preview">{{viewing?'返回正式画面':'查看当前草稿'}}</button>
        <button v-if="!session.applied" class="primary" :disabled="busy||dirty||session.stale||!!session.proposal||!session.preview.passed" @click="act('apply',{previewId:session.preview.id})">应用整份草稿</button>
        <button v-else :disabled="busy||dirty||session.applied.undone" @click="act('undo')">撤销本次应用</button>
      </section>
      <details v-if="!busy" class="discussion-restart"><summary>其他任务操作</summary>
        <button :disabled="dirty" @click="act('restart')">基于已保存工程开启新任务</button>
      </details>
    </template>
    <p v-if="error||session?.error" role="alert">{{error||session.error}}</p>
  </section>`,
};
