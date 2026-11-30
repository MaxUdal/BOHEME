import * as THREE from './zodiac-three.module.js?v=1';

export const finishes = {
  B:0x262523, BR:0x8e6947, W:0xf4efea, BRB:0xb68570, CB:0xa46d52, CR:0xcbd1d5, G:0xd0a75c,
  GM:0x505458, MG:0xb49a61, MW:0xe8e5df, NB:0xafaaa3, SGM:0x656e75,
};

export function mountZodiacViewer(host,{builder = false} = {}) {
  const renderer = new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.setClearColor(0xe9e4dc);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-label',builder ? 'Схема выбранного комплекта. Для поворота перетащите изображение мышью.' : 'Модель смесителя Zodiac 132-SYS. Для поворота перетащите изображение мышью.');
  canvas.setAttribute('role','img');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32,1,.1,40);
  const finish = new THREE.MeshStandardMaterial({color:0xb89c73,metalness:.85,roughness:.31});
  const dark = new THREE.MeshStandardMaterial({color:0x343333,roughness:.6});
  const wall = new THREE.MeshStandardMaterial({color:0xd9d0c4,roughness:.9});
  const geometries = new Set();
  const model = new THREE.Group();
  scene.add(model);
  scene.add(new THREE.HemisphereLight(0xfff8ea,0x8a8076,2.0));
  const light = new THREE.DirectionalLight(0xffffff,3);
  light.position.set(2,5,5);
  light.castShadow = true;
  light.shadow.mapSize.set(1024,1024);
  Object.assign(light.shadow.camera,{left:-2,right:2,top:2,bottom:-2,near:.1,far:12});
  light.shadow.normalBias = .013;
  light.shadow.bias = -.0004;
  light.shadow.radius = 3;
  scene.add(light);

  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x8e8a83);
  const panelGeometry = new THREE.PlaneGeometry(5,7);
  const panelMaterial = new THREE.MeshBasicMaterial({color:new THREE.Color(3,3,3),side:THREE.DoubleSide});
  for (const [x,y,z] of [[-3,2,4],[4,2,-2],[0,6,0]]) {
    const lightPanel = new THREE.Mesh(panelGeometry,panelMaterial);
    lightPanel.position.set(x,y,z);
    lightPanel.lookAt(0,0,0);
    studio.add(lightPanel);
  }
  const generator = new THREE.PMREMGenerator(renderer);
  const environment = generator.fromScene(studio,.06);
  scene.environment = environment.texture;
  panelGeometry.dispose();
  panelMaterial.dispose();
  generator.dispose();

  function mesh(parent,geometry,material,x,y,z) {
    geometries.add(geometry);
    const part = new THREE.Mesh(geometry,material);
    part.position.set(x,y,z);
    part.castShadow = true;
    part.receiveShadow = true;
    parent.add(part);
    return part;
  }
  function cylinder(parent,radius,length,x,y,z,axis = 'y',material = finish) {
    const part = mesh(parent,new THREE.CylinderGeometry(radius,radius,length,32),material,x,y,z);
    if (axis === 'z') part.rotation.x = Math.PI / 2;
    if (axis === 'x') part.rotation.z = Math.PI / 2;
    return part;
  }
  function box(parent,width,height,depth,material,x,y,z) {
    return mesh(parent,new THREE.BoxGeometry(width,height,depth),material,x,y,z);
  }
  const backing = box(model,20,20,.10,wall,0,0,-.065);
  backing.castShadow = false;

  const mixer = new THREE.Group();
  model.add(mixer);
  // The manufacturer drawing gives a 445 × 90 mm facade and a Ø24 mm hand shower.
  const scale = .005;
  const px = millimeters => (millimeters - 222.5) * scale;
  box(mixer,445*scale,90*scale,.037,finish,0,0,.022);
  for (const [left,width] of [[0,131],[131,61],[192,61],[253,61],[314,131]]) {
    box(mixer,(width-.8)*scale,89*scale,.017,finish,px(left+width/2),0,.047);
  }
  for (const [x,radius] of [[100,.105],[377,.119]]) {
    cylinder(mixer,radius*.97,.037,px(x),0,.073,'z');
    cylinder(mixer,radius,.123,px(x),0,.143,'z');
    cylinder(mixer,radius*.965,.014,px(x),0,.210,'z');
  }
  const grip = new THREE.TorusGeometry(.117,.004,8,48);
  for (const z of [.14,.16,.18]) mesh(mixer,grip,finish,px(377),0,z);

  const handShower = new THREE.Group();
  model.add(handShower);
  const wandX = px(36);
  box(handShower,.135,.24,.10,dark,wandX,-.016,.10);
  cylinder(handShower,.060,.77,wandX,-.021,.195);
  cylinder(handShower,.052,.060,wandX,-.421,.195);
  cylinder(handShower,.041,.060,wandX,-.476,.195);
  cylinder(handShower,.042,.055,px(100),-.126,.155);
  cylinder(handShower,.032,.045,px(100),-.176,.155);
  const nozzle = new THREE.SphereGeometry(.011,10,8);
  for (let row=0;row<12;row++) {
    for (const x of [-.021,.021]) mesh(handShower,nozzle,dark,wandX+x,.308-row*.023,.252);
  }

  const hoseCurve = new THREE.CatmullRomCurve3([
    [wandX,-.50,.195],[wandX-.018,-.82,.23],[wandX+.10,-1.17,.27],
    [px(100)-.06,-1.19,.27],[px(100)+.067,-.89,.21],[px(100),-.20,.155],
  ].map(point => new THREE.Vector3(...point)));
  mesh(handShower,new THREE.TubeGeometry(hoseCurve,90,.019,16,false),finish,0,0,0);
  const rib = new THREE.TorusGeometry(.019,.0025,6,14);
  const ribNormal = new THREE.Vector3(0,0,1);
  for (let i=1;i<93;i++) {
    const t = i/93;
    const point = hoseCurve.getPointAt(t);
    const ring = mesh(handShower,rib,finish,point.x,point.y,point.z);
    ring.quaternion.setFromUnitVectors(ribNormal,hoseCurve.getTangentAt(t));
  }

  const upperModels = new Map();
  const jetGeometry = new THREE.SphereGeometry(.010,8,6);
  geometries.add(jetGeometry);
  for (const code of ['419','419-2','625-30','421-TOP','422-TOP','423-TOP','427-TOP','428','429','430','629-QUBIC-SET','629-UNO-SET']) {
    const head = new THREE.Group();
    const arm = /-TOP$/.test(code);
    const spectre = code === '423-TOP';
    const cell = code === '427-TOP';
    const profiledHead = spectre || cell;
    const ceilingArm = /^629-/.test(code);
    const cascade = code === '625-30';
    const wallMounted = /^(?:419|625-30)/.test(code);
    const round = ['422-TOP','423-TOP','427-TOP','430','629-UNO-SET'].includes(code);
    const depth = wallMounted ? .83 : .70;
    const width = spectre ? .69 : cell ? .85 : round ? .75 : wallMounted ? .49 : .70;
    const thickness = spectre ? .028 : cell ? .090 : .035;
    const centerZ = wallMounted || arm ? .50 : .36;
    const y = 1.07;
    if (wallMounted) box(head,width,.20,.055,finish,0,y-.07,.03);
    else if (profiledHead) {
      const armY = y + (spectre ? .14 : .23);
      const wallY = spectre ? armY : y + .12;
      cylinder(head,.065,.035,0,wallY,.032,'z');
      tube(head,[[0,wallY,.04],[0,(wallY+armY)/2,.26],[0,armY,.48]],spectre ? .024 : .028);
      cylinder(head,spectre ? .026 : .032,armY-y,0,(armY+y)/2,.48);
    } else if (arm) {
      cylinder(head,.065,.035,0,y+.065,.03,'z');
      cylinder(head,.024,centerZ,0,y+.065,centerZ/2,'z');
      cylinder(head,.025,.075,0,y+.04,centerZ);
    } else if (ceilingArm) {
      cylinder(head,.022,.28,0,y+.16,centerZ);
    } else cylinder(head,.10,.12,0,y+.075,centerZ);
    if (round) {
      cylinder(head,width/2,thickness,0,y,centerZ);
      if (profiledHead) cylinder(head,width*(spectre ? .44 : .47),.012,0,y-thickness/2,centerZ,'y',dark);
      else cylinder(head,.15,.030,0,y-.022,centerZ);
    } else {
      box(head,width,.042,depth,finish,0,y,centerZ);
    }
    const points = [];
    if (profiledHead) {
      const rings = spectre ? 4 : 7;
      for (let ring=1;ring<=rings;ring++) {
        const radius = width*.42*ring/rings;
        for (let jet=0;jet<ring*6;jet++) {
          const angle = jet*Math.PI*2/(ring*6);
          points.push([Math.cos(angle)*radius,y-thickness/2-.009,centerZ+Math.sin(angle)*radius]);
        }
      }
    } else {
      for (let x=-3;x<=3;x++) for (let z=-3;z<=3;z++) {
        if (!round || Math.hypot(x,z)<3.9) points.push([x*width/9,y-.025,centerZ+z*depth/9]);
      }
    }
    const jets = new THREE.InstancedMesh(jetGeometry,dark,points.length);
    const matrix = new THREE.Matrix4();
    points.forEach(([x,y,z],index) => jets.setMatrixAt(index,matrix.makeTranslation(x,y,z)));
    if (!cascade) head.add(jets);
    if (cascade) box(head,width*.85,.008,.025,dark,0,y-.022,centerZ+depth*.4);
    if (code === '419-2') box(head,width*.68,.009,.039,dark,0,y-.024,centerZ+depth*.40);
    if (code === '428' || code === '429') {
      for (const x of [-.25,.25]) box(head,.012,.009,.26,dark,x,y-.023,centerZ);
      if (code === '429') box(head,.21,.009,.014,dark,0,y-.023,centerZ+.26);
    }
    head.name = code;
    head.visible = false;
    upperModels.set(code,head);
    model.add(head);
  }

  const mixerModels = new Map();
  function mixerGroup(code) {
    const group = new THREE.Group();
    group.name = code;
    group.visible = false;
    mixerModels.set(code,group);
    model.add(group);
    return group;
  }
  function tube(group,points,radius) {
    const curve = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
    mesh(group,new THREE.TubeGeometry(curve,48,radius,12,false),finish,0,0,0);
  }
  function control(group,x,y,{radius = .09,lever = false,thermostat = false} = {}) {
    cylinder(group,radius,.115,x,y,.115,'z');
    if (lever) cylinder(group,.014,.12,x,y-.13,.157);
    if (thermostat) {
      cylinder(group,radius*.88,.012,x,y,.176,'z',dark);
      box(group,.013,.007,.005,finish,x,y+radius*.67,.184);
    }
  }
  const tech = mixerGroup('154');
  const oval = new THREE.Shape();
  oval.absellipse(0,0,.145,.265,0,Math.PI*2,false,0);
  mesh(tech,new THREE.ExtrudeGeometry(oval,{depth:.033,bevelEnabled:false,curveSegments:32}),finish,0,0,.025);
  control(tech,0,.105,{radius:.061});
  control(tech,0,-.105,{radius:.076,thermostat:true});
  cylinder(tech,.062,.034,-.36,-.64,.034,'z');
  tube(tech,[[-.36,-.64,.04],[-.36,-.64,.30],[-.36,-.68,.42],[-.36,-.76,.44]],.032);
  cylinder(tech,.046,.035,.56,.36,.035,'z');
  cylinder(tech,.035,.095,.56,.36,.093,'z');
  tube(tech,[[.58,.35,.135],[.58,-.54,.15],[.57,-1.01,.18],[.50,-1.08,.20],[.46,-.93,.22]],.014);

  for (const code of ['135-2','135-3','134-2','134-3']) {
    const group = mixerGroup(code);
    const thermostat = code.startsWith('134');
    box(group,.38,.83,.045,finish,0,0,.045);
    control(group,0,.19,{radius:.088});
    control(group,0,-.18,{radius:.102,lever:!thermostat,thermostat});
  }
  for (const code of ['154-4','154-5','627']) {
    const group = mixerGroup(code);
    if (code === '154-5') {
      box(group,.39,.39,.042,finish,0,0,.043);
      box(group,.15,.15,.114,finish,0,0,.116);
    } else {
      cylinder(group,.19,.038,0,0,.045,'z');
      control(group,0,0,{lever:code === '627',thermostat:code === '154-4'});
    }
  }
  for (const code of ['124-3','124-4','124-5','124-T-3','124-T-4','124-T-5']) {
    const group = mixerGroup(code);
    const count = Number(code.at(-1));
    for (let i=0;i<count;i++) {
      const x = (i-(count-1)/2)*.23;
      cylinder(group,.092,.038,x,0,.045,'z');
      control(group,x,0,{radius:.071,thermostat:code.includes('-T-') && i === count-1});
    }
  }
  for (const prefix of ['','624-2 + ','624-3 + ','624-4 + ']) {
    for (const tail of prefix ? ['627','627-T-CTRL + 627-T'] : ['627-T-CTRL + 627-T']) {
      const group = mixerGroup(prefix+tail);
      const parts = (prefix+tail).split(' + ');
      parts.forEach((part,i) => {
        const y = ((parts.length-1)/2-i)*.29;
        cylinder(group,.109,.038,0,y,.045,'z');
        control(group,0,y,{radius:.075,lever:part === '627',thermostat:part === '627-T'});
      });
    }
  }

  const spoutModels = new Map();
  for (const code of ['625','625-2','625-30']) {
    const group = new THREE.Group();
    group.name = code;
    group.visible = false;
    spoutModels.set(code,group);
    model.add(group);
    if (code === '625') {
      cylinder(group,.071,.035,.23,-.73,.034,'z');
      tube(group,[[.23,-.73,.04],[.23,-.73,.28],[.23,-.77,.40],[.23,-.84,.42]],.036);
    } else {
      const width = code === '625-30' ? .64 : .42;
      box(group,width,.14,.043,finish,.20,-.71,.034);
      box(group,width,.034,.49,finish,.20,-.74,.28);
      box(group,width*.85,.008,.016,dark,.20,-.761,.51);
    }
  }
  const handRail = new THREE.Group();
  model.add(handRail);
  cylinder(handRail,.018,.99,wandX-.11,-.01,.13);
  for (const y of [-.48,.45]) cylinder(handRail,.035,.11,wandX-.11,y,.077,'z');
  handRail.visible = false;
  const handHeads = new Map();
  for (const [code,radius] of [['423-SET',.082],['427-SET',.121]]) {
    const head = new THREE.Group();
    head.name = code;
    cylinder(head,radius,.033,wandX,.37,.198,'z');
    cylinder(head,radius*.85,.011,wandX,.37,.219,'z',dark);
    head.visible = false;
    handHeads.set(code,head);
    model.add(head);
  }

  const viewButtons = document.createElement('div');
  viewButtons.className = 'zodiacViewerButtons';
  let angle = -.33, elevation = .13, distance = 3.85;
  let visibleUpper = null;
  function draw() {
    const actualDistance = distance * (visibleUpper ? 1.38 : 1) * Math.max(1,1.18 / camera.aspect);
    const centerY = visibleUpper ? -.05 : -.43;
    camera.position.set(Math.sin(angle)*actualDistance,centerY+elevation*actualDistance,Math.cos(angle)*actualDistance);
    camera.lookAt(0,centerY,.10);
    renderer.render(scene,camera);
  }
  for (const [symbol,label,change] of [
    ['↶','Повернуть влево',() => { angle = Math.max(-1.05,angle-.18); }],
    ['↷','Повернуть вправо',() => { angle = Math.min(1.05,angle+.18); }],
    ['+','Приблизить',() => { distance = Math.max(2.6,distance-.35); }],
    ['−','Отдалить',() => { distance = Math.min(6,distance+.35); }],
    ['⟲','Сбросить вид',() => { angle = -.33; elevation = .13; distance = 3.85; }],
  ]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'outline';
    button.textContent = symbol;
    button.setAttribute('aria-label',label);
    button.addEventListener('click',() => { change(); draw(); });
    viewButtons.append(button);
  }

  let pointer = null;
  canvas.addEventListener('pointerdown',event => {
    pointer = {id:event.pointerId,x:event.clientX,y:event.clientY};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event => {
    if (pointer?.id !== event.pointerId) return;
    angle = THREE.MathUtils.clamp(angle + (event.clientX-pointer.x)*.009,-1.15,1.15);
    elevation = THREE.MathUtils.clamp(elevation + (event.clientY-pointer.y)*.005,-.15,.65);
    pointer = {id:event.pointerId,x:event.clientX,y:event.clientY};
    draw();
  });
  canvas.addEventListener('lostpointercapture',() => { pointer = null; });
  host.replaceChildren(canvas,viewButtons);
  function resize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
    draw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  return {
    update({sku,mixerModel,upperModel,upperSku,handModel,handMount,spoutModel,finishCode}) {
      visibleUpper = upperModels.get(upperModel ?? upperSku?.replace(/-[A-Z]+$/i,'')) ?? null;
      if (builder) {
        mixer.visible = /^13[0-3]-SYS$/.test(mixerModel);
        for (const [code,group] of mixerModels) group.visible = code === mixerModel;
        handShower.visible = Boolean(handModel) || /^13[23]-SYS$/.test(mixerModel);
        handRail.visible = Boolean(handModel) && handMount === 'rail';
        for (const [code,group] of handHeads) group.visible = code === handModel;
        for (const [code,group] of spoutModels) group.visible = code === spoutModel;
      }
      for (const head of upperModels.values()) head.visible = head === visibleUpper;
      const code = finishCode || sku?.split('-').at(-1)?.toUpperCase();
      finish.color.setHex(finishes[code] ?? finishes.CR);
      finish.metalness = code === 'MW' || code === 'B' ? .28 : .88;
      finish.roughness = ['BRB','CB','MG','NB','B','MW'].includes(code) ? .38 : .22;
      draw();
    },
    dispose() {
      observer.disconnect();
      geometries.forEach(geometry => geometry.dispose());
      for (const material of [finish,dark,wall]) material.dispose();
      environment.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
