export const BIO_TEMPLATE = 'three-zone-bio';

export function biologicalDocument(base) {
  const unit = {id:'BIO-01', kind:'processUnit', title:'生化处理'};
  const basin = {...base.basin, id:'BIO-T01', ownerId:unit.id, title:'三分区生化池'};
  const cells = [
    ['cell-a','混合区',18,327], ['cell-b','曝气一区',345,655], ['cell-c','曝气二区',673,982],
  ].map(([id,title,left,right]) => ({
    id, title, kind:'cell', ownerId:basin.id, hostId:basin.id, bounds:[left,18,right,382], level:2.8,
  }));
  const yard = {id:'blower-yard', kind:'installationArea', title:'池外风机基础', bounds:[-340,28,-60,210]};
  const common = {ownerId:unit.id};
  const objects = [
    {...base.objects[0], ...common, hostId:'cell-a', x:160, y:215, title:'混合区潜水搅拌机'},
    {...base.objects[2], ...common, hostId:'cell-b', measures:'cell-b', x:609, y:60, title:'曝气一区液位'},
    {...common, id:'BL-101', kind:'blower', title:'池外鼓风机', hostId:yard.id, serves:['cell-b','cell-c'], x:-200, y:110, z:0, mount:'yardBase', state:'停止', slots:{run:'boolean',fault:'boolean'}},
    ...[['DF-101','cell-b',492],['DF-102','cell-c',820]].map(([id,hostId,x]) => ({
      ...common, id, kind:'diffuser', title:id==='DF-101'?'曝气一区曝气装置':'曝气二区曝气装置',
      hostId, serves:[hostId], x, y:237, z:0, mount:'floorGrid', slots:{},
    })),
  ].map(object=>({...object,bindings:{}}));
  const port = (id,objectId,direction,anchor) => ({id,objectId,direction,medium:'air',anchor});
  const ports = [
    port('BL-101:out','BL-101','out',{offset:[47,0,45]}),
    port('air-in','air-header','in',{position:[-65,102,184]}),
    port('air-b','air-header','out',{position:[492,102,184]}),
    port('air-c','air-header','out',{position:[820,102,184]}),
    port('DF-101:in','DF-101','in',{offset:[0,0,20]}),
    port('DF-102:in','DF-102','in',{offset:[0,0,20]}),
  ];
  const connections = [
    ['air-supply','BL-101:out','air-in','overhead'],
    ['air-branch-b','air-b','DF-101:in','inletDrop'],
    ['air-branch-c','air-c','DF-102:in','inletDrop'],
  ].map(([id,source,target,route]) => ({id,source,target,route,kind:'pipe'}));
  const view = Object.fromEntries(['plan','depth'].map(mode=>[mode,{
    origin:base.view[mode].origin, labels:Object.fromEntries(objects.map(object=>[object.id,[0,0]])),
  }]));
  return {...base, template:BIO_TEMPLATE, title:basin.title, unit, basin, cells, yard, objects,
    levelSources:{'cell-b':'LT-101'}, networks:[{id:'air-header',kind:'manifold',title:'空气总管',ports:['air-in','air-b','air-c']}],
    ports, connections, interfaces:[], view};
}
