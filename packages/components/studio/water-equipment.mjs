// Reusable equipment contracts. Artwork contains no operational state or point IDs.
const waterSlot = (key, label, kind = 'number', role = 'extra', required = false) => ({
  key, label, kinds: [kind], role, required,
});
const waterRunSlots = () => [
  waterSlot('run', '运行反馈', 'boolean', 'run', true),
  waterSlot('fault', '故障反馈', 'boolean', 'fault'),
  waterSlot('value', '运行频率', 'number', 'value'),
];
const waterProcessSlots = (label, extras = []) => [
  waterSlot('value', label, 'number', 'value', true),
  waterSlot('run', '运行反馈', 'boolean', 'run'),
  waterSlot('fault', '故障反馈', 'boolean', 'fault'),
  ...extras.map(([key, name]) => waterSlot(key, name)),
];
const waterPorts = (labels = ['进口', '出口', '辅助进口', '排放口'], geometry = {}) => [
  {id:'left', label:labels[0], x:0, y:35, direction:'in', anchor:[14,35]},
  {id:'right', label:labels[1], x:100, y:35, direction:'out', anchor:[86,35]},
  {id:'top', label:labels[2], x:35, y:0, direction:'in', anchor:[35,12]},
  {id:'bottom', label:labels[3], x:75, y:68, direction:'out', anchor:[75,58]},
].map(p=>({...p,...geometry[p.id]}));
const waterDevice = (label, prefix, keywords, slots, ports, description) => ({
  label, prefix, category:'devices', keywords, description,
  w:240, h:330, pictureHeight:220, slots, ports:ports.map(p=>p.id), portDefinitions:ports,
});
const waterUnit = (label, prefix, keywords, slots, ports, description) => ({
  label, prefix, category:'units', keywords, description,
  w:600, h:440, pictureHeight:300, slots, ports:ports.map(p=>p.id), portDefinitions:ports,
});
// These basins use 2:1 artwork in the 600×300 viewport of a 600×440 node.
const basinPort = (id, label, x, imageY, direction, routingSide, medium = 'water') => {
  const y = imageY * 300 / 440;
  return { id, label, x, y, direction, routingSide, medium, anchor:[x,y] };
};
const basinSection = (id, label, slots) => ({ id, label, slots });
export const waterEquipment = {
  gravityThickener:waterDevice('重力浓缩池','TK','污泥 浓缩 浓缩池 thickener',waterProcessSlots('液位',[['solids','出泥含固率']]),waterPorts(['进泥口','出泥口','上清液口','排空口'],{left:{anchor:[15,30]},right:{anchor:[85,44]},top:{direction:'out',anchor:[15,28],routingSide:'left'}}),'重力浓缩与刮泥单元；上清液、浓缩污泥分别接管。'),
  screwPump:{...waterDevice('螺杆进泥泵','P','进泥 螺杆 pump',waterRunSlots(),waterPorts(['吸入口','排出口','冲洗口','排空口'],{left:{anchor:[3,42]},right:{anchor:[56,22],routingSide:'top'}}),'容积式螺杆泵；运行、故障及频率独立绑定。'),w:300,h:210,pictureHeight:140},
  decanterCentrifuge:{...waterDevice('离心脱水机','DC','污泥 离心 脱水 centrifuge',waterRunSlots().map(s=>s.key==='value'?{...s,label:'转速'}:s).concat([waterSlot('torque','扭矩'),waterSlot('moisture','泥饼含水率')]),waterPorts(['进泥口','泥饼出口','药液接口','分离液出口'],{left:{anchor:[6,23]},right:{anchor:[92,29]},bottom:{anchor:[35,38]}}),'卧螺离心脱水设备；与叠螺机分别定义。'),w:320,h:240,pictureHeight:115},
  polymerPreparation:waterUnit('PAM 三槽制备装置','PAM','三槽 加药 熟化 PAM polymer',waterProcessSlots('投加配比',[['level','储液液位']]),waterPorts(['配水进口','药液出口','干粉入口','放空口']),'溶解、熟化、储液三槽制备与投加单元。'),
  cakeSilo:{...waterDevice('泥饼输送与料仓','BN','泥饼 料仓 螺旋 外运 silo',waterProcessSlots('料仓料位'),waterPorts(['泥饼进口','出料口','检修口','放空口'],{left:{anchor:[8,30]},right:{anchor:[60,58]}}),'螺旋输送与泥饼暂存单元，料位独立绑定。'),w:240,h:330,pictureHeight:220},
  staticMixer:{...waterDevice('管道静态混合器','SMX','调理 静态 混合 mixer',[waterSlot('value','过泥流量','number','value')],waterPorts(['进泥口','调理泥出口','药液进口','排空口'],{left:{anchor:[5,18]},right:{anchor:[95,18]},top:{anchor:[50,5]}}),'无电机的管道混合器，独立药液接口。'),w:200,h:180,pictureHeight:70},
  motor:waterDevice('电动机','EM','电机 驱动 motor',waterRunSlots(),[],'独立电动机，无工艺流体接口；风机和泵使用各自独立组件。'),
  submersibleMixer:waterDevice('潜水推流器','SM','潜水 搅拌 推流 mixer',waterRunSlots(),[],'潜水推流搅拌设备；运行、故障及频率分别绑定。'),
  gritSeparator:waterDevice('砂水分离器','GSW','沉砂 螺旋 砂水 分离 grit',waterRunSlots(),waterPorts(['砂水进口','排砂出口','冲洗进口','分离水出口'],{left:{anchor:[8,28]},right:{anchor:[92,25]}}),'螺旋砂水分离设备；接口为工艺示意，可在元素定义调整。'),
  dissolvedAirFlotation:waterUnit('溶气气浮装置','DAF','气浮 溶气 絮凝 除油 flotation',waterProcessSlots('出水浊度',[['pressure','溶气压力'],['recycleFlow','回流流量']]),waterPorts(['进水口','清水出口','加药口','浮渣出口'],{left:{anchor:[20,33]},right:{anchor:[97,30]}}),'溶气、浮选和表面刮渣单元，反馈均使用已配置测点。'),
  liftStation:waterUnit('一体化提升泵站','LS','提升 污水 泵站 wet well',waterProcessSlots('集水井液位',[['flow','出水流量'],['pressure','出口压力']]),waterPorts(['污水进口','压力出水','检修接口','放空口'],{left:{anchor:[29,41]},right:{anchor:[70,15]},top:{anchor:[50,5]},bottom:{anchor:[50,65]}}),'双泵提升单元；整机状态使用独立整机点，内部结构为静态示意。'),
  rootsBlower: {
    ...waterDevice('罗茨曝气风机', 'RB', '曝气 鼓风 罗茨 roots blower',
      waterProcessSlots('送风量', [['pressure','出口压力'], ['frequency','运行频率']]),
      [
        {id:'left', label:'进气口', x:10, y:34.5, direction:'in', anchor:[10,34.5], medium:'air'},
        {id:'right', label:'曝气出风口', x:96.5, y:36, direction:'out', anchor:[96.5,36], medium:'air'},
      ], '正排量罗茨式鼓风机组，独立组态运行、故障、送风量、压力和频率。'),
    w: 340, h: 295, pictureHeight: 165,
  },
  submersiblePump: waterDevice('潜污泵','SP','潜水 排污 提升 泵房 pump',waterRunSlots(),[
    {id:'bottom',label:'吸入口',x:44,y:68,direction:'in',anchor:[44,61]},
    {id:'right',label:'排出口',x:100,y:48.5,direction:'out',anchor:[82,48.5]},
  ],'潜水排污泵；运行、故障和频率独立绑定。'),
  verticalMixer: waterDevice('立式搅拌机','MX','混合 絮凝 搅拌 桨 mixer',waterRunSlots(),[],
    '立式减速电机、搅拌轴与桨叶；作为机械设备放入池体附近，无工艺管接口。'),
  chemicalTank: waterDevice('立式药箱','CT','储罐 药罐 酸碱 PAC PAM tank',[
    waterSlot('value','液位','number','value',true), waterSlot('fault','液位报警','boolean','fault'),
  ],[
    {id:'top',label:'补药口',x:40,y:0,direction:'in',anchor:[40,14]},
    {id:'right',label:'供药口',x:100,y:58,direction:'out',anchor:[78,58]},
  ],'立式储药罐；液位为工程量，报警使用已有布尔点。'),
  pressureFilter: waterDevice('压力过滤器','PF','砂滤 多介质 活性炭 净水 filter',waterProcessSlots('出口压力',[
    ['differentialPressure','过滤压差'], ['flow','出水流量'],
  ]),waterPorts(['原水进口','滤后水出口','反洗进口','排污口']),
    '压力式多介质过滤器；出口压力、压差和流量分别绑定。'),
  screenRake: waterDevice('机械格栅','GS','粗格栅 细格栅 预处理 除污 screen',waterRunSlots(),
    [
      {id:'left',label:'进水口',x:0,y:50,direction:'in',anchor:[10,50]},
      {id:'right',label:'出水口',x:100,y:33,direction:'out',anchor:[93,33]},
      {id:'top',label:'排渣口',x:95,y:5,direction:'out',anchor:[80,13]},
    ],
    '含短渠段的机械格栅；进出水与排渣接口独立。'),
  screwPress: waterDevice('叠螺脱水机','DP','污泥 脱水 压滤 螺旋 screw press',[
    ...waterRunSlots(),waterSlot('feedFlow','进泥流量'),waterSlot('dryness','泥饼含固率'),
  ],waterPorts(['进泥口','泥饼出口','冲洗口','滤液出口']),
    '叠螺污泥脱水设备；频率、进泥流量和含固率独立显示。'),
  lamellaClarifier: waterUnit('高效沉淀池','HC','高密度 斜管 混合 絮凝 澄清 Densadeg Actiflo',
    [...waterProcessSlots('出水浊度',[
      ['sludgeLevel','泥位'],['recycleFlow','回流流量'],['pacRate','PAC 投加量'],['pamRate','PAM 投加量'],
    ]),waterSlot('rapidRun','快速搅拌运行','boolean'),waterSlot('rapidFault','快速搅拌故障','boolean'),waterSlot('rapidHz','快速搅拌频率'),
    waterSlot('flocRun','絮凝搅拌运行','boolean'),waterSlot('flocFault','絮凝搅拌故障','boolean'),waterSlot('flocHz','絮凝搅拌频率')],waterPorts(['原水进口','清水出口','加药接口','回流 / 排泥口'],{
      left:{y:31,anchor:[5,31]},right:{y:31,anchor:[95,31]},top:{x:56,anchor:[56,19]},bottom:{y:70,anchor:[75,59]},
    }),
    '混合、絮凝与斜管沉淀一体单元；两台搅拌机反馈独立，整机运行 / 故障使用已有整机点，不自动合并。'),
  highRateClarifier: {
    ...waterUnit('高密度絮凝沉淀单元','HRC','高效沉淀 Densadeg 13 快混 PAC PAM 回流污泥',
      [
        ...waterProcessSlots('出水浊度', [
          ['sludgeLevel','泥位'], ['recycleFlow','回流流量'], ['pacRate','PAC 投加量'], ['pamRate','PAM 投加量'],
        ]),
        waterSlot('rapidRun','快速搅拌运行','boolean'),
        waterSlot('rapidFault','快速搅拌故障','boolean'),
        waterSlot('rapidHz','快速搅拌频率'),
        waterSlot('flocRun','絮凝搅拌运行','boolean'),
        waterSlot('flocFault','絮凝搅拌故障','boolean'),
        waterSlot('flocHz','絮凝搅拌频率'),
      ], [
        {id:'left',label:'原水进口',anchor:[2.3,32],x:2.3,y:32,direction:'in',medium:'water'},
        {id:'right',label:'清水出口',anchor:[98,32],x:98,y:32,direction:'out',medium:'water'},
        {id:'pacIn',label:'快混 PAC 进口',anchor:[23.1,13.9],x:23.1,y:13.9,direction:'in',routingSide:'top',medium:'pac'},
        {id:'pamIn',label:'絮凝 PAM 进口',anchor:[45.1,13.9],x:45.1,y:13.9,direction:'in',routingSide:'top',medium:'pam'},
        {id:'bottom',label:'排泥接口',anchor:[68.4,61.2],x:68.4,y:61.2,direction:'out',medium:'sludge'},
      ], '快混、絮凝、斜管澄清和排泥；PAC 与 PAM 各接独立进口，搅拌机与回流反馈各读其自身测点。'),
    contractVersion: 1,
    sections: [
      {id:'monitor',label:'沉淀运行',slots:['run','fault','value']},
      {id:'rapidMix',label:'快混与 PAC 投加',slots:['rapidRun','rapidFault','rapidHz','pacRate']},
      {id:'flocculation',label:'絮凝与 PAM 投加',slots:['flocRun','flocFault','flocHz','pamRate']},
      {id:'sludge',label:'回流排泥',slots:['sludgeLevel','recycleFlow']},
    ],
  },
  dualChemicalDosing: {
    ...waterUnit('PAC／PAM 双加药装置','DCD','双加药 PAC PAM 投加 三槽 熟化 计量 skid',
      [
        ...waterProcessSlots('PAC 箱液位', [
          ['tankBLevel','PAM 箱液位'], ['doseFlowA','PAC 投加流量'], ['doseFlowB','PAM 投加流量'],
          ['frequencyA','PAC 泵频率'], ['frequencyB','PAM 泵频率'],
        ]),
        waterSlot('pumpARun','PAC 泵运行','boolean'),
        waterSlot('pumpAFault','PAC 泵故障','boolean'),
        waterSlot('pumpBRun','PAM 泵运行','boolean'),
        waterSlot('pumpBFault','PAM 泵故障','boolean'),
      ], [
        {id:'pacOut',label:'PAC 投加出口',anchor:[14.5,56],x:14.5,y:56,direction:'out',routingSide:'left',medium:'pac'},
        {id:'pamOut',label:'PAM 投加出口',anchor:[88,53],x:88,y:53,direction:'out',routingSide:'right',medium:'pam'},
      ], 'PAC 日用储罐与 PAM 三槽制备采用独立计量泵和输出法兰。两路加药独立绑点。'),
    contractVersion: 1,
    sections: [
      {id:'monitor',label:'装置运行',slots:['run','fault']},
      {id:'pac',label:'PAC 储药与计量',slots:['value','pumpARun','pumpAFault','doseFlowA','frequencyA']},
      {id:'pam',label:'PAM 制备与计量',slots:['tankBLevel','pumpBRun','pumpBFault','doseFlowB','frequencyB']},
    ],
  },
  circularClarifier: waterUnit('二沉池','SC','辐流 沉淀 刮吸泥 澄清 clarifier',
    waterProcessSlots('泥位', [['turbidity','出水浊度'],['recycleFlow','回流流量']]),
    waterPorts(['混合液进口','澄清水出口','辅助进口','回流 / 剩余污泥口'],{
      left:{y:31,anchor:[5,31]},right:{y:31,anchor:[95,31]},bottom:{x:50,y:70,anchor:[50,60]},
    }),
    '辐流式二沉池；含中心进水、溢流堰和刮泥结构的静态剖视。'),
  aerationTank: waterUnit('生物曝气池','AT','生化 活性污泥 A2O 好氧 DO aeration',
    waterProcessSlots('溶解氧', [['level','液位'],['airFlow','曝气流量']]),
    waterPorts(['进水口','混合液出口','空气进口','放空口']),
    '带曝气盘和空气管路的生物处理池；溶解氧、液位、风量分别绑定。'),
  mbrModule: waterUnit('MBR 膜池','MBR','膜生物反应 膜组器 膜箱 超滤 membrane',
    waterProcessSlots('跨膜压差', [['permeateFlow','产水流量'],['level','液位']]),
    waterPorts(['混合液进口','产水出口','曝气进口','排泥口']),
    '浸没式膜池、膜架与底部曝气管；压差、产水和液位为独立测点。'),
  dosingSkid: waterUnit('成套加药装置','DS','PAC PAM 次氯酸钠 计量 消毒 投加 dosing',
    [...waterProcessSlots('药箱 A 液位', [['tankBLevel','药箱 B 液位'],['doseFlowA','A 路投加流量'],['doseFlowB','B 路投加流量'],['frequencyA','A 泵频率'],['frequencyB','B 泵频率']]),
      waterSlot('pumpARun','A 泵运行','boolean'),waterSlot('pumpAFault','A 泵故障','boolean'),
      waterSlot('pumpBRun','B 泵运行','boolean'),waterSlot('pumpBFault','B 泵故障','boolean')],
    waterPorts(['补药口','投加出口','稀释水进口','排空口'],{right:{y:47,anchor:[84,47]}}),
    '双药箱、计量泵与控制柜；A / B 路液位、流量、频率及反馈分别绑定，整机状态使用已有整机点。'),
  filterTrain: waterUnit('重力滤池','GF','砂滤 滤料 反冲洗 V型 快滤 净水 filtration',
    waterProcessSlots('滤后浊度', [['level','液位'],['headLoss','水头损失']]),
    waterPorts(['原水进口','滤后水出口','反洗排水口','反洗进口'],{
      left:{y:19,anchor:[4,19]},right:{y:30,anchor:[96,30]},top:{direction:'out'},bottom:{x:51,y:70,anchor:[51,63],direction:'in'},
    }),
    '单格重力滤池，显示滤料分层与配水系统；可复制组建多格滤池。'),
  roSkid: waterUnit('RO 反渗透装置','RO','净水 纯水 膜分离 高压 reverse osmosis',
    waterProcessSlots('产水电导率', [['permeateFlow','产水流量'],['pressure','进膜压力']]),
    waterPorts(['原水进口','产水出口','清洗进口','浓水出口'],{left:{y:52,anchor:[5,52]},right:{y:42,anchor:[94,42]}}),
    '高压泵、膜壳与管路组成的 RO 单元；产水与浓水接口分开。'),
  uvChannel: waterUnit('紫外消毒渠','UV','紫外 灯管 消毒 出水 uv disinfection',
    waterProcessSlots('紫外剂量', [['intensity','紫外强度'],['flow','过水流量']]),
    waterPorts(['进水口','出水口','清洗接口','放空口']),
    '开放渠式紫外灯组；剂量、强度与流量仅显示已有测点，不计算消毒效果。'),
  equalizationBasin: {
    ...waterUnit('双格调节池','EQ','调节池 来水均衡 分格 调蓄 均质 污水 equalization',
      [waterSlot('value','A 格液位','number','value',true), waterSlot('levelB','B 格液位'),
        waterSlot('mixARun','A 格搅拌运行','boolean'), waterSlot('mixBRun','B 格搅拌运行','boolean'),
        waterSlot('outflow','出水流量')],
      [
        basinPort('left','污水进口',1.7,50,'in','left'),
        basinPort('right','调节出水口',98.5,53,'out','right'),
        basinPort('top','回流进口',74,5,'in','top'),
        basinPort('bottom','放空口',87.5,90.6,'out','bottom'),
      ], '带中央隔墙和两台潜水搅拌机。两格分别绑定液位与搅拌反馈。'),
    contractVersion:1,
    sections:[
      basinSection('cell-a','A 格',['value','mixARun']),
      basinSection('cell-b','B 格',['levelB','mixBRun']),
      basinSection('header','公共出水',['outflow']),
    ],
  },
  gritChamber: {
    ...waterUnit('双渠平流沉砂池','GRC','平流 沉砂 渠道 进水 预处理 grit chamber',
      [waterSlot('value','过渠流量','number','value',true), waterSlot('level','渠 A 液位'),
        waterSlot('levelB','渠 B 液位'), waterSlot('gritPumpRun','排砂泵运行','boolean')],
      [
        basinPort('left','预处理进水',1.3,51.8,'in','left'),
        basinPort('right','沉砂出水',98.3,51.8,'out','right'),
        basinPort('bottom','含砂排放口',17.7,82.4,'out','bottom','sludge'),
      ], '两条并行渠道、进水闸和砂斗，过渠流量、分渠液位及排砂反馈分别绑定。'),
    contractVersion:1,
    sections:[
      basinSection('header','进水与排砂',['value','gritPumpRun']),
      basinSection('lane-a','沉砂渠 A',['level']),
      basinSection('lane-b','沉砂渠 B',['levelB']),
    ],
  },
  a2oBasin: {
    ...waterUnit('A²/O 三分区生化池','A2O','A2O AAO 厌氧 缺氧 好氧 脱氮除磷 生化 污水',
      [waterSlot('value','好氧区溶解氧','number','value',true), waterSlot('anaerobicOrp','厌氧区 ORP'),
        waterSlot('anoxicOrp','缺氧区 ORP'), waterSlot('airFlow','曝气风量'),
        waterSlot('anaerobicRun','厌氧搅拌运行','boolean'), waterSlot('anoxicRun','缺氧搅拌运行','boolean'),
        waterSlot('recycleFlow','内回流流量')],
      [
        basinPort('left','进水口',1.5,47.3,'in','left'),
        basinPort('right','混合液出口',98,47.3,'out','right'),
        basinPort('airIn','曝气进口',75.4,11.8,'in','top','air'),
        basinPort('recycleIn','内回流进口',31,72.6,'in','bottom'),
        basinPort('bottom','放空口',68.4,90.8,'out','bottom'),
      ], '厌氧、缺氧与好氧三段串联；混合液、内回流与空气可从图上分别接管。'),
    contractVersion:1,
    sections:[
      basinSection('anaerobic','厌氧区',['anaerobicOrp','anaerobicRun']),
      basinSection('anoxic','缺氧区',['anoxicOrp','anoxicRun','recycleFlow']),
      basinSection('aerobic','好氧区',['value','airFlow']),
    ],
  },
  baffledFlocculator: {
    ...waterUnit('折板絮凝池','BF','水力 折板 絮凝 混凝 净水 flocculation',
      [waterSlot('value','絮凝过水流量','number','value',true), waterSlot('level','进口段液位'),
        waterSlot('midLevel','中段液位'), waterSlot('endLevel','末段液位')],
      [
        basinPort('left','混合水进口',1.5,47.5,'in','left'),
        basinPort('right','絮凝出水口',98.4,47.5,'out','right'),
        basinPort('bottom','排空口',68,89.2,'out','bottom'),
      ], '三段水力折板间距逐段变化，提供分段液位和总流量槽位。'),
    contractVersion:1,
    sections:[
      basinSection('inlet','进口段',['value','level']),
      basinSection('middle','中段',['midLevel']),
      basinSection('outlet','末段',['endLevel']),
    ],
  },
  vFilterBasin: {
    ...waterUnit('双格 V 型滤池','VF','V型 V 形 双格 重力 砂滤 反洗 净水 gravity filter',
      [waterSlot('value','滤后总管浊度','number','value',true), waterSlot('headLoss','A 格水头损失'),
        waterSlot('headLossB','B 格水头损失'), waterSlot('washARun','A 格反洗运行','boolean'),
        waterSlot('washBRun','B 格反洗运行','boolean')],
      [
        basinPort('left','待滤水进口',1.6,26.4,'in','left'),
        basinPort('right','滤后水出口',98.5,46,'out','right'),
        basinPort('washA','A 格反洗进水',30.5,90.5,'in','bottom'),
        basinPort('washB','B 格反洗进水',69.2,90.5,'in','bottom'),
      ], '两个滤格、V 形配水槽、滤料层与下部配水结构。反洗入口和反馈按格定义。'),
    contractVersion:1,
    sections:[
      basinSection('header','滤后总管',['value']),
      basinSection('cell-a','A 滤格',['headLoss','washARun']),
      basinSection('cell-b','B 滤格',['headLossB','washBRun']),
    ],
  },
  clearwellBasin: {
    ...waterUnit('双格清水池','CW','清水池 清水箱 蓄水 接触 消毒 净水 clearwell',
      [waterSlot('value','A 格液位','number','value',true), waterSlot('levelB','B 格液位'),
        waterSlot('residualChlorine','出水余氯'), waterSlot('outflow','出水流量')],
      [
        basinPort('left','滤后水进口',1.4,46.3,'in','left'),
        basinPort('right','清水出口',98.5,77.7,'out','right'),
        basinPort('bottom','放空口',49.9,87.7,'out','bottom'),
      ], '带顶部检修孔及内部导流隔板。两格液位、出水余氯与总流量各自绑定。'),
    contractVersion:1,
    sections:[
      basinSection('cell-a','A 格',['value']),
      basinSection('cell-b','B 格',['levelB']),
      basinSection('header','公共出水',['residualChlorine','outflow']),
    ],
  },
};

export const waterEquipmentGroups = {
  devices: Object.keys(waterEquipment).filter(key=>waterEquipment[key].category==='devices'),
  units: Object.keys(waterEquipment).filter(key=>waterEquipment[key].category==='units'),
};
