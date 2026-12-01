import * as THREE from './zodiac-three.module.js?v=1';

export const finishes = {
  B:0x262523, BR:0x8e6947, W:0xf4efea, BRB:0xb68570, CB:0xa46d52, CR:0xcbd1d5, G:0xd0a75c,
  GM:0x505458, MG:0xb49a61, MW:0xe8e5df, NB:0xafaaa3, SGM:0x656e75,
};

const polishedMetal = {roughness:.13, metalness:.96, envMapIntensity:1.15};
const brushedMetal = {roughness:.38, metalness:.86, envMapIntensity:.91};
const matteMetal = {roughness:.55, metalness:.77, envMapIntensity:.77};
const matteCoating = {roughness:.66, metalness:.04, envMapIntensity:.74};
const finishMaterials = {
  CR:polishedMetal, G:polishedMetal, SGM:polishedMetal,
  BRB:brushedMetal, CB:brushedMetal, NB:brushedMetal,
  BR:matteMetal, GM:matteMetal, MG:matteMetal,
  B:matteCoating, MW:matteCoating, W:matteCoating,
};

export function mountZodiacViewer(host,{builder = false, unoMixerModels = null, actions = null} = {}) {
  const renderer = new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.setClearColor(0xe9e4dc);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = builder ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = builder ? 1.05 : 1.25;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-label',builder ? 'Схема выбранного комплекта. Перетащите изображение для поворота. Используйте колесо мыши для изменения масштаба.' : 'Модель смесителя Zodiac 132-SYS. Для поворота перетащите изображение мышью.');
  canvas.setAttribute('role','img');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32,1,.1,40);
  const finish = new THREE.MeshStandardMaterial({color:0xb89c73,metalness:.85,roughness:.31});
  const dark = new THREE.MeshStandardMaterial({color:0x343333,roughness:.6});
  const showerNozzles = new THREE.MeshStandardMaterial({color:0x57534f,roughness:.72});
  const cellLattice = new THREE.MeshStandardMaterial({color:0x807d77,metalness:.40,roughness:.43});
  const wall = new THREE.MeshPhysicalMaterial({color:0xd9d0c4,roughness:.9});
  const ceilingMaterial = builder ? new THREE.MeshStandardMaterial({color:0xffffff,roughness:.92,emissive:0xffffff,emissiveIntensity:.28}) : null;
  const tileWalls = builder ? [wall.clone(),wall.clone(),wall.clone()] : [];
  const floorY = -2.35;
  const mm = millimeters => millimeters * .0022;
  const fromTray = millimeters => floorY + mm(millimeters);
  const ceilingY = fromTray(2500);
  const wallCenterX = -.55;
  const wallWidth = 5.6;
  const partitionDepth = 1.55;
  const partitionThickness = .10;
  const partitionOffset = (wallWidth + partitionThickness)/2;
  const geometries = new Set();
  const model = new THREE.Group();
  scene.add(model);
  scene.add(new THREE.HemisphereLight(0xfffaf3,0x8a8076,builder ? 1.48 : 2));
  const light = new THREE.DirectionalLight(0xffffff,builder ? 1.95 : 3);
  light.position.set(2,5,5);
  light.castShadow = true;
  light.shadow.mapSize.set(1024,1024);
  Object.assign(light.shadow.camera,{left:-2,right:2,top:2,bottom:-2,near:.1,far:12});
  light.shadow.normalBias = .013;
  light.shadow.bias = -.0004;
  light.shadow.radius = 3;
  scene.add(light);
  if (builder) {
    const fill = new THREE.DirectionalLight(0xfff1de,.48);
    fill.position.set(-3,1,4);
    scene.add(fill);
  }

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
  const backing = builder
    ? box(model,wallWidth,ceilingY-floorY,.10,tileWalls[0],wallCenterX,(floorY+ceilingY)/2,-.065)
    : box(model,20,20,.10,wall,0,0,-.065);
  backing.castShadow = false;
  if (builder) {
    const floor = mesh(model,new THREE.PlaneGeometry(wallWidth,3.8),wall,wallCenterX,floorY,1.84);
    floor.rotation.x = -Math.PI/2;
    const right = box(model,partitionThickness,ceilingY-floorY,partitionDepth,tileWalls[1],wallCenterX+partitionOffset,(floorY+ceilingY)/2,.73);
    const left = box(model,partitionThickness,ceilingY-floorY,partitionDepth,tileWalls[2],wallCenterX-partitionOffset,(floorY+ceilingY)/2,.73);
    // Map each tile texture to the matching interior face of its wall.
    backing.material = [wall,wall,wall,wall,tileWalls[0],wall];
    right.material = [wall,tileWalls[1],wall,wall,wall,wall];
    left.material = [tileWalls[2],wall,wall,wall,wall,wall];
    const ceiling = box(model,wallWidth,.10,partitionDepth,ceilingMaterial,wallCenterX,ceilingY+.05,.73);
    for (const surface of [floor,right,left,ceiling]) surface.castShadow = false;
    const drain = mesh(model,new THREE.PlaneGeometry(.95,.10),dark,wallCenterX,floorY+.004,.52);
    drain.rotation.x = -Math.PI/2;
    drain.castShadow = false;
  }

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
  cylinder(handShower,builder ? mm(24)/(.78*2) : .060,.77,wandX,-.021,.195);
  cylinder(handShower,.052,.060,wandX,-.421,.195);
  cylinder(handShower,.041,.060,wandX,-.476,.195);
  cylinder(handShower,.042,.055,px(100),-.126,.155);
  cylinder(handShower,.032,.045,px(100),-.176,.155);
  const nozzle = new THREE.SphereGeometry(builder ? mm(1.3)/.78 : .011,10,8);
  for (let row=0;row<12;row++) {
    if (builder) {
      const wandRadius = mm(12)/.78;
      for (const offset of [-.42,0,.42]) {
        const x = wandRadius*offset;
        const z = .195+Math.sqrt(wandRadius**2-x**2);
        mesh(handShower,nozzle,showerNozzles,wandX+x,.332-row*mm(4)/.78,z);
      }
    } else {
      for (const x of [-.021,.021]) mesh(handShower,nozzle,dark,wandX+x,.308-row*.023,.252);
    }
  }

  const hosePoints = builder ? [
    [wandX,-.50,.195],[wandX+.02,-.86,.21],[wandX+.12,-1.44,.27],
    [wandX+.29,-1.47,.27],[wandX+.32,-.89,.19],[wandX+.33,-.38,.11],
  ] : [
    [wandX,-.50,.195],[wandX-.018,-.82,.23],[wandX+.10,-1.17,.27],
    [px(100)-.06,-1.19,.27],[px(100)+.067,-.89,.21],[px(100),-.20,.155],
  ];
  if (builder) cylinder(handShower,.044,.07,wandX+.33,-.36,.048,'z');
  const hoseCurve = new THREE.CatmullRomCurve3(hosePoints.map(point => new THREE.Vector3(...point)));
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
  function addCellSprayFace(head, radius, faceY, centerZ) {
    const cellRadius = .018;
    const ring = new THREE.RingGeometry(cellRadius*.78,cellRadius*.99,6);
    ring.rotateZ(Math.PI/6);
    ring.rotateX(Math.PI/2);
    geometries.add(ring);
    const insert = new THREE.CylinderGeometry(.0048,.0068,.006,10);
    geometries.add(insert);
    const cells = [];
    const rows = Math.ceil(radius/(cellRadius*1.5));
    const pitch = Math.sqrt(3)*cellRadius;
    for (let row=-rows;row<=rows;row++) {
      const z = row*1.5*cellRadius;
      for (let column=-rows;column<=rows;column++) {
        const x = (column+Math.abs(row%2)*.5)*pitch;
        if (Math.hypot(x,z)+cellRadius > radius) continue;
        cells.push([x,centerZ+z]);
      }
    }
    const grid = new THREE.InstancedMesh(ring,cellLattice,cells.length);
    const outlets = new THREE.InstancedMesh(insert,showerNozzles,cells.length);
    const matrix = new THREE.Matrix4();
    cells.forEach(([x,z],index) => {
      grid.setMatrixAt(index,matrix.makeTranslation(x,faceY-.001,z));
      outlets.setMatrixAt(index,matrix.makeTranslation(x,faceY-.0035,z));
    });
    head.add(grid,outlets);
  }

  // Visible plates from the Boheme drawings. The mounting hardware sits above the ceiling.
  const recessedPanels = {
    '428': {width:600, depth:600, thickness:2, rows:13, columns:13, sprayWidth:335, sprayDepth:335, slotOffset:222, slotLength:200},
    '429': {width:700, depth:500, thickness:5, rows:24, columns:30, sprayWidth:610, sprayDepth:400, slotOffset:240, slotLength:195},
    '430': {width:400, depth:400, thickness:20},
  };
  const recessedJetGeometry = new THREE.CylinderGeometry(mm(2.9),mm(2.1),mm(3.2),12);
  const outletGeometry = new THREE.CircleGeometry(mm(.93),10).rotateX(Math.PI/2);
  geometries.add(recessedJetGeometry);
  geometries.add(outletGeometry);

  function buildRecessedPanel(head, code) {
    const panel = recessedPanels[code];
    const thickness = mm(panel.thickness);
    const faceY = -thickness + mm(.3);
    const jets = [];
    if (code === '430') {
      cylinder(head,mm(200),thickness,0,faceY+thickness/2,0);
      cylinder(head,mm(101),mm(2),0,faceY-mm(1),0);
      for (const [radius,count] of [[35,12],[62,21],[88,32],[120,43],[150,53],[178,62]]) {
        for (let index=0;index<count;index++) {
          const angle = 2*Math.PI*index/count;
          const y = faceY - mm(radius < 100 ? 2 : 0);
          jets.push([mm(radius*Math.cos(angle)),y,mm(radius*Math.sin(angle))]);
        }
      }
      for (let index=0;index<3;index++) {
        const angle = 2*Math.PI*index/3 + Math.PI/2;
        cylinder(head,mm(8),mm(1.2),mm(19*Math.cos(angle)),faceY-mm(2.5),mm(19*Math.sin(angle)),'y',dark);
      }
    } else {
      const halfWidth = mm(panel.width)/2;
      const halfDepth = mm(panel.depth)/2;
      const corner = mm(code === '428' ? 8 : 3);
      const outline = new THREE.Shape();
      outline.moveTo(-halfWidth+corner,-halfDepth);
      outline.lineTo(halfWidth-corner,-halfDepth);
      outline.quadraticCurveTo(halfWidth,-halfDepth,halfWidth,-halfDepth+corner);
      outline.lineTo(halfWidth,halfDepth-corner);
      outline.quadraticCurveTo(halfWidth,halfDepth,halfWidth-corner,halfDepth);
      outline.lineTo(-halfWidth+corner,halfDepth);
      outline.quadraticCurveTo(-halfWidth,halfDepth,-halfWidth,halfDepth-corner);
      outline.lineTo(-halfWidth,-halfDepth+corner);
      outline.quadraticCurveTo(-halfWidth,-halfDepth,-halfWidth+corner,-halfDepth);
      const edge = mm(.35);
      const plate = new THREE.ExtrudeGeometry(outline,{
        depth:thickness-2*edge, bevelEnabled:true, bevelThickness:edge,
        bevelSize:0, bevelSegments:1, curveSegments:5,
      }).rotateX(-Math.PI/2);
      mesh(head,plate,finish,0,faceY+edge,0);
      for (const side of [-1,1]) {
        box(head,mm(4),mm(.7),mm(panel.slotLength),dark,side*mm(panel.slotOffset),faceY-mm(.25),0);
      }
      for (let row=0;row<panel.rows;row++) for (let col=0;col<panel.columns;col++) {
        const x = (col/(panel.columns-1)-.5)*panel.sprayWidth;
        const z = (row/(panel.rows-1)-.5)*panel.sprayDepth;
        if (Math.abs(Math.abs(x)-panel.slotOffset)<5 && Math.abs(z)<panel.slotLength/2+4) continue;
        jets.push([mm(x),faceY,mm(z)]);
      }
      for (const side of [-1,1]) for (const end of [-1,1]) {
        const x = side*mm(code === '428' ? 230 : 245);
        const z = end*mm(code === '428' ? 230 : 178);
        cylinder(head,mm(code === '428' ? 4 : 8),mm(1.2),x,faceY-mm(.6),z,'y',dark);
      }
    }
    const nozzles = new THREE.InstancedMesh(recessedJetGeometry,finish,jets.length);
    const outlets = new THREE.InstancedMesh(outletGeometry,dark,jets.length);
    const transform = new THREE.Matrix4();
    jets.forEach(([x,y,z],index) => {
      nozzles.setMatrixAt(index,transform.makeTranslation(x,y-mm(1),z));
      outlets.setMatrixAt(index,transform.makeTranslation(x,y-mm(2.65),z));
    });
    head.add(nozzles,outlets);
    head.position.set(wallCenterX,ceilingY,.73);
  }

  for (const code of ['419','419-2','625-30','421-TOP','422-TOP','423-TOP','427-TOP','428','429','430','629-QUBIC-SET','629-UNO-SET']) {
    const head = new THREE.Group();
    head.name = code;
    head.visible = false;
    upperModels.set(code,head);
    model.add(head);
    if (builder && recessedPanels[code]) {
      buildRecessedPanel(head,code);
      head.traverse(part => { part.castShadow = false; });
      continue;
    }
    const arm = /-TOP$/.test(code);
    const spectre = code === '423-TOP';
    const uno = builder && code === '422-TOP';
    const cell = code === '427-TOP';
    const profiledHead = spectre || cell;
    const ceilingArm = /^629-/.test(code);
    const cascade = code === '625-30';
    const wallMounted = /^(?:419|625-30)/.test(code);
    const round = ['422-TOP','423-TOP','427-TOP','430','629-UNO-SET'].includes(code);
    const measuredFusion = builder && (code === '419' || code === '419-2');
    const measuredSpectre = builder && spectre;
    const depth = measuredFusion ? mm(550) : wallMounted ? .83 : .70;
    const width = measuredFusion ? mm(230) : measuredSpectre ? mm(300) : spectre ? .69 : cell ? .85 : round ? .75 : wallMounted ? .49 : .70;
    const thickness = measuredFusion ? mm(25) : measuredSpectre ? mm(15) : spectre ? .028 : cell ? .090 : .035;
    const centerZ = measuredFusion ? depth/2 : measuredSpectre ? mm(380)-mm(25)/2 : wallMounted || arm ? .50 : .36;
    const y = 1.07;
    if (wallMounted) {
      const plateHeight = measuredFusion ? mm(150) : .20;
      box(head,width,plateHeight,.055,finish,0,y-(plateHeight-thickness)/2,.0275);
    }
    else if (profiledHead) {
      const armY = y + (spectre ? .14 : .23);
      const armEnd = measuredSpectre ? centerZ : .48;
      const wallY = spectre ? armY : y + .12;
      cylinder(head,.065,.035,0,wallY,.032,'z');
      tube(head,[[0,wallY,.04],[0,(wallY+armY)/2,.26],[0,armY,armEnd]],measuredSpectre ? mm(25)/2 : spectre ? .024 : .028);
      cylinder(head,spectre ? .026 : .032,armY-y,0,(armY+y)/2,armEnd);
    } else if (arm) {
      cylinder(head,.065,.035,0,y+.065,.03,'z');
      cylinder(head,.024,centerZ,0,y+.065,centerZ/2,'z');
      cylinder(head,.025,.075,0,y+.04,centerZ);
    } else if (ceilingArm) {
      cylinder(head,.022,.28,0,y+.16,centerZ);
    } else cylinder(head,.10,.12,0,y+.075,centerZ);
    if (round) {
      cylinder(head,width/2,thickness,0,y,centerZ);
      if (profiledHead) {
        const faceRadius = width*(spectre ? .44 : .47);
        cylinder(head,faceRadius,.012,0,y-thickness/2,centerZ,'y',spectre ? finish : dark);
        if (cell) addCellSprayFace(head,faceRadius,y-thickness/2-.006,centerZ);
      }
      else if (!uno) cylinder(head,.15,.030,0,y-.022,centerZ);
    } else {
      box(head,width,measuredFusion ? thickness : .042,depth,finish,0,y,centerZ);
    }
    const points = [];
    if (uno || spectre) {
      const radius = width*(uno ? .445 : .41);
      const pitch = mm(18);
      const rows = Math.ceil(radius/(pitch*.866));
      const faceY = y-thickness/2-(spectre ? .007 : .002);
      for (let row=-rows;row<=rows;row++) {
        const z = row*pitch*.866;
        for (let column=-rows;column<=rows;column++) {
          const x = (column+Math.abs(row%2)*.5)*pitch;
          if (Math.hypot(x,z) <= radius) points.push([x,faceY,centerZ+z]);
        }
      }
    } else if (measuredFusion) {
      const sprayStart = code === '419-2' ? 265 : 220;
      for (let x=-5;x<=5;x++) for (let z=sprayStart;z<=525;z+=20) {
        points.push([mm(x*18),y-thickness/2-.003,mm(z)]);
      }
    } else if (!cell) {
      for (let x=-3;x<=3;x++) for (let z=-3;z<=3;z++) {
        if (!round || Math.hypot(x,z)<3.9) points.push([x*width/9,y-.025,centerZ+z*depth/9]);
      }
    }
    const jets = new THREE.InstancedMesh(spectre ? recessedJetGeometry : jetGeometry,
      spectre ? finish : showerNozzles,points.length);
    const openings = spectre ? new THREE.InstancedMesh(outletGeometry,dark,points.length) : null;
    const matrix = new THREE.Matrix4();
    points.forEach(([x,y,z],index) => {
      jets.setMatrixAt(index,matrix.makeTranslation(x,y,z));
      openings?.setMatrixAt(index,matrix.makeTranslation(x,y-mm(1.65),z));
    });
    if (!cascade && !cell) head.add(jets);
    if (openings) head.add(openings);
    if (cascade) box(head,width*.85,.008,.025,dark,0,y-.022,centerZ+depth*.4);
    if (code === '419-2') box(head,width*.68,.009,.039,dark,0,y-(measuredFusion ? thickness/2 : .021)-.003,measuredFusion ? mm(225) : centerZ-depth*.12);
    if (code === '428' || code === '429') {
      for (const x of [-.25,.25]) box(head,.012,.009,.26,dark,x,y-.023,centerZ);
      if (code === '429') box(head,.21,.009,.014,dark,0,y-.023,centerZ+.26);
    }
    if (builder) {
      const ceilingHead = !wallMounted && !arm;
      const mountTop = y + (ceilingArm ? .30 : .135);
      head.position.set(wallCenterX,ceilingHead ? ceilingY-mountTop : fromTray(2150)-y+thickness/2,0);
      if (ceilingHead) {
        head.position.z = .30;
        head.traverse(part => { part.castShadow = false; });
      }
    }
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
  const unoGeometries = new Map();
  const unoMarkings = new Map();
  function addUnoControl(group,sku,y) {
    const source = unoMixerModels?.[sku];
    if (!source) return false;
    if (!unoGeometries.has(sku)) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(source.positions,3));
      geometry.setAttribute('normal',new THREE.Float32BufferAttribute(source.normals,3));
      geometry.setIndex(source.indices);
      geometry.scale(mm(1000),mm(1000),mm(1000));
      unoGeometries.set(sku,geometry);
      if (sku !== '627') {
        const texture = new THREE.TextureLoader().load(
          new URL(`./uno-markings-${sku}.jpg`,import.meta.url).href,
          () => { if (!disposed) draw(); },
        );
        const material = new THREE.MeshBasicMaterial({
          color:0xd9d6cd,alphaMap:texture,alphaTest:.35,toneMapped:false,
        });
        unoMarkings.set(sku,{texture,material});
      }
    }
    mesh(group,unoGeometries.get(sku),finish,0,y,0);
    const markings = unoMarkings.get(sku);
    if (markings) {
      const print = mesh(group,new THREE.CircleGeometry(mm(39),64),markings.material,0,y,mm(3.3));
      print.castShadow = false;
    }
    return true;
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
    box(group,builder ? mm(120) : .38,builder ? mm(210) : .83,.045,finish,0,0,builder ? .023 : .045);
    control(group,0,builder ? mm(40) : .19,{radius:builder ? mm(45)/2 : .088});
    control(group,0,builder ? -mm(40) : -.18,{radius:builder ? mm(45)/2 : .102,lever:!thermostat,thermostat});
    if (builder) group.scale.z = .55;
  }
  for (const code of ['154-4','154-5','627']) {
    const group = mixerGroup(code);
    if (code === '627' && addUnoControl(group,code,0)) continue;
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
        if (addUnoControl(group,part,y)) return;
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
    if (code === '625' && builder) {
      cylinder(group,mm(62)/2,mm(5),0,mm(55),mm(2.5),'z');
      tube(group,[[0,mm(55),0],[0,mm(55),mm(135)],[0,mm(49),mm(159)],[0,mm(30),mm(177)],[0,mm(12),mm(180)],[0,0,mm(180)]],mm(24)/2);
    } else if (code === '625') {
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
    for (let row=-3;row<=3;row++) for (let column=-3;column<=3;column++) {
      if (Math.hypot(row,column)>3.5) continue;
      const pitch = radius*.22;
      cylinder(head,.004,.004,wandX+column*pitch,.37+row*pitch,.225,'z',showerNozzles);
    }
    head.visible = false;
    handHeads.set(code,head);
    model.add(head);
  }

  if (builder) {
    const mixerHeight = fromTray(1050);
    mixer.position.set(wallCenterX,mixerHeight,0);
    mixer.scale.setScalar(.44);
    for (const group of mixerModels.values()) group.position.set(wallCenterX,mixerHeight,0);
    for (const [code,group] of spoutModels) {
      const [outletX,outletY] = code === '625' ? [0,0] : [.20,-.765];
      group.position.set(wallCenterX-outletX,fromTray(650)-outletY,0);
    }
    const handScale = .78;
    const handX = wallCenterX-mm(350);
    for (const group of [handShower,handRail,...handHeads.values()]) {
      group.scale.setScalar(handScale);
      group.position.set(handX-wandX*handScale,fromTray(1350)+.016*handScale,0);
    }
  }

  const placeholders = new THREE.Group();
  const placeholderMaterial = builder ? new THREE.MeshBasicMaterial({
    color:0x89949e,transparent:true,opacity:.38,depthWrite:false,
  }) : null;
  function addPlaceholder(...sources) {
    const group = new THREE.Group();
    for (const source of sources) {
      const copy = source.clone(true);
      copy.visible = true;
      copy.traverse(part => {
        if (!part.isMesh) return;
        part.material = placeholderMaterial;
        part.castShadow = false;
        part.receiveShadow = false;
      });
      group.add(copy);
    }
    placeholders.add(group);
    return group;
  }
  const placeholderParts = builder ? {
    upper:addPlaceholder(upperModels.get('419'),upperModels.get('428')),
    hand:addPlaceholder(handShower),
    spout:addPlaceholder(spoutModels.get('625')),
    mixer:addPlaceholder(mixerModels.get('124-3')),
  } : null;
  if (builder) model.add(placeholders);

  const viewButtons = document.createElement('div');
  viewButtons.className = 'zodiacViewerButtons';
  const defaultAngle = builder ? 0 : -.33;
  const defaultElevation = builder ? -.035 : .13;
  const angleLimit = builder ? .55 : 1.05;
  let angle = defaultAngle, elevation = defaultElevation, distance = 3.85;
  let visibleUpper = null;
  let ceilingView = false;
  let ceilingLookDown = 0;
  let ceilingSelected = false;
  const overviewCenter = new THREE.Vector3(wallCenterX,(floorY+ceilingY)/2,.70);
  const overviewCorners = [];
  if (builder) {
    for (const x of [wallCenterX-partitionOffset-partitionThickness/2,wallCenterX+partitionOffset+partitionThickness/2])
      for (const y of [floorY,ceilingY+.10])
        for (const z of [-.115,.73+partitionDepth/2])
          overviewCorners.push(new THREE.Vector3(x,y,z).sub(overviewCenter));
  }
  const cameraOffset = new THREE.Vector3();
  const cameraSpace = new THREE.Vector3();
  const inverseCameraRotation = new THREE.Quaternion();
  const ceilingViewButton = document.createElement('button');
  ceilingViewButton.type = 'button';
  ceilingViewButton.className = 'outline showerSceneAction showerSceneEye';
  ceilingViewButton.title = 'Вид на потолок';
  ceilingViewButton.setAttribute('aria-label',ceilingViewButton.title);
  ceilingViewButton.hidden = true;
  ceilingViewButton.setAttribute('aria-pressed','false');
  function setCeilingView(active) {
    ceilingView = active;
    ceilingLookDown = 0;
    ceilingViewButton.setAttribute('aria-pressed',String(active));
    updateShowerViewLabel();
  }
  function updateShowerViewLabel() {
    ceilingViewButton.title = ceilingView ? 'Общий вид' :
      ceilingSelected ? 'Вид на потолок' : 'Крупный план верхнего душа';
    ceilingViewButton.setAttribute('aria-label',ceilingViewButton.title);
  }
  function draw() {
    if (ceilingView && visibleUpper) {
      const sphere = new THREE.Box3().setFromObject(visibleUpper).getBoundingSphere(new THREE.Sphere());
      const zoom = distance / 3.85;
      const viewDistance = (ceilingSelected ? 2.45 : 1.65) * Math.max(.78,zoom);
      const verticalAngle = Math.asin(Math.min(.95,sphere.radius*1.14/viewDistance));
      const fitAngle = Math.max(verticalAngle,Math.atan(Math.tan(verticalAngle)/camera.aspect));
      camera.fov = Math.max(32,THREE.MathUtils.radToDeg(fitAngle*2));
      camera.updateProjectionMatrix();
      const downwardAngle = 1.02;
      const horizontalDistance = Math.cos(downwardAngle)*viewDistance;
      camera.position.set(
        sphere.center.x + Math.sin(angle)*horizontalDistance,
        sphere.center.y - Math.sin(downwardAngle)*viewDistance,
        sphere.center.z + Math.cos(angle)*horizontalDistance,
      );
      camera.lookAt(sphere.center.x,sphere.center.y-ceilingLookDown*4,sphere.center.z);
      renderer.render(scene,camera);
      return;
    }
    const overviewFov = builder ? 38 : 32;
    if (camera.fov !== overviewFov) {
      camera.fov = overviewFov;
      camera.updateProjectionMatrix();
    }
    if (builder) {
      const overviewElevation = ceilingSelected ? -.21 + elevation-defaultElevation : elevation;
      cameraOffset.set(Math.sin(angle),overviewElevation,Math.cos(angle)).normalize();
      camera.position.copy(overviewCenter).add(cameraOffset);
      camera.lookAt(overviewCenter);
      inverseCameraRotation.copy(camera.quaternion).invert();
      const verticalRoom = Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*.95;
      const horizontalRoom = verticalRoom*camera.aspect;
      let fitDistance = 0;
      for (const corner of overviewCorners) {
        cameraSpace.copy(corner).applyQuaternion(inverseCameraRotation);
        fitDistance = Math.max(fitDistance,cameraSpace.z +
          Math.max(Math.abs(cameraSpace.x)/horizontalRoom,Math.abs(cameraSpace.y)/verticalRoom));
      }
      camera.position.copy(overviewCenter).addScaledVector(cameraOffset,fitDistance*distance/3.85);
      renderer.render(scene,camera);
      return;
    }
    const actualDistance = distance * (visibleUpper ? 1.38 : 1) *
      Math.max(1,1.18 / camera.aspect);
    const centerY = visibleUpper ? -.05 : -.43;
    camera.position.set(Math.sin(angle)*actualDistance,centerY+elevation*actualDistance,Math.cos(angle)*actualDistance);
    camera.lookAt(0,centerY,.10);
    renderer.render(scene,camera);
  }
  function zoomBy(delta) {
    const next = THREE.MathUtils.clamp(distance+delta,2.6,6);
    if (next === distance) return false;
    distance = next;
    return true;
  }
  function tilt(delta) {
    if (ceilingView) {
      ceilingLookDown = THREE.MathUtils.clamp(ceilingLookDown+delta*1.5,0,1);
      return;
    }
    elevation = THREE.MathUtils.clamp(elevation+delta,builder ? -.32 : -.15,.65);
  }
  for (const [symbol,label,change] of [
    ...(!builder ? [
      ['↶','Повернуть влево',() => { angle = Math.max(-angleLimit,angle-.18); }],
      ['↷','Повернуть вправо',() => { angle = Math.min(angleLimit,angle+.18); }],
    ] : []),
    ['+','Приблизить',() => zoomBy(-.35)],
    ['−','Отдалить',() => zoomBy(.35)],
    ['⟲','Сбросить вид',() => { angle = defaultAngle; elevation = defaultElevation; distance = 3.85; setCeilingView(false); }],
  ]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'outline';
    button.textContent = symbol;
    button.setAttribute('aria-label',label);
    button.addEventListener('click',() => { change(); draw(); });
    viewButtons.append(button);
  }

  if (builder) {
    canvas.addEventListener('wheel',event => {
      if (event.ctrlKey || event.metaKey || !event.deltaY) return;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
      const delta = THREE.MathUtils.clamp(event.deltaY*unit*.0035,-.7,.7);
      if (!zoomBy(delta)) return;
      event.preventDefault();
      draw();
    },{passive:false});
    ceilingViewButton.addEventListener('click',() => { distance = 3.85; setCeilingView(!ceilingView); draw(); });
    (actions ?? viewButtons).prepend(ceilingViewButton);
  }

  let pointer = null;
  canvas.addEventListener('pointerdown',event => {
    pointer = {id:event.pointerId,x:event.clientX,y:event.clientY};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event => {
    if (pointer?.id !== event.pointerId) return;
    const dragLimit = builder ? angleLimit : 1.15;
    angle = THREE.MathUtils.clamp(angle + (event.clientX-pointer.x)*.009,-dragLimit,dragLimit);
    tilt((event.clientY-pointer.y)*.005);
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

  let wallFinish = '';
  const tileTextures = new Map();
  const glazedTile = {faces:[1,2,3,4,5,6], filter:'none', tint:0xc2c2c2, width:mm(400), ratio:8, joint:mm(1.5), glazed:true};
  const tilePresets = {
    stone: {faces:[2,10,11,12,15], grout:'#a39789', filter:'brightness(.83) contrast(1.34)', tint:0xc7c7c7},
    'dark-marble': {faces:[1,2,3,4,5], grout:'#504a44', filter:'brightness(.69) contrast(1.09)', tint:0xe1e1e1, polished:true},
    cotto: {...glazedTile, grout:'#92664f'},
    verde: {...glazedTile, grout:'#657064'},
    blue: {...glazedTile, grout:'#60717e'},
    wood: {faces:[2,3,4,5,6], grout:'#827360', filter:'none', tint:0xe0e0e0, ratio:6, stagger:true},
  };
  let disposed = false;

  function wallTexture(images, width, offset, preset) {
    const pattern = document.createElement('canvas');
    const pixelsPerUnit = 320;
    pattern.width = Math.round(width * pixelsPerUnit);
    pattern.height = Math.round((ceilingY-floorY) * pixelsPerUnit);
    const ctx = pattern.getContext('2d');
    const tileWidth = (preset.width ?? 2.64) * pixelsPerUnit;
    const tileHeight = tileWidth / (preset.ratio ?? 2);
    const joint = preset.glazed ? preset.joint * pixelsPerUnit : 3;
    const relief = preset.glazed ? document.createElement('canvas') : null;
    if (relief) {
      relief.width = pattern.width;
      relief.height = pattern.height;
    }
    const reliefContext = relief?.getContext('2d',{alpha:false});
    ctx.fillStyle = preset.grout;
    ctx.fillRect(0,0,pattern.width,pattern.height);
    // Darken highlights before the scene lighting so the source veining stays visible.
    ctx.filter = preset.filter;
    for (let row=0; row*tileHeight<pattern.height; row++) {
      const shift = preset.glazed ? row%2 * tileWidth/2 : preset.stagger ? row%3 * tileWidth/3 : 0;
      for (let column=0; column*tileWidth-shift<pattern.width; column++) {
        let tileIndex = row*2+column+offset;
        if (preset.glazed) {
          const seed = Math.imul(row+1, 0x9e3779b1) ^ Math.imul(column+offset*17+1, 0x85ebca77);
          tileIndex = (seed ^ seed >>> 16) >>> 0;
        }
        const face = images[tileIndex%images.length];
        const x = column*tileWidth-shift+joint/2;
        const y = row*tileHeight+joint/2;
        const faceWidth = tileWidth-joint;
        const faceHeight = tileHeight-joint;
        ctx.drawImage(face,x,y,faceWidth,faceHeight);
        if (reliefContext) {
          reliefContext.fillStyle = '#606060';
          reliefContext.fillRect(x,y,faceWidth,faceHeight);
          reliefContext.fillStyle = '#b0b0b0';
          reliefContext.fillRect(x+1,y+1,faceWidth-2,faceHeight-2);
          reliefContext.fillStyle = '#e0e0e0';
          reliefContext.fillRect(x+2,y+2,faceWidth-4,faceHeight-4);
        }
      }
    }
    if (preset.polished) {
      ctx.filter = 'none';
      ctx.globalCompositeOperation = 'screen';
      const ceilingLight = ctx.createLinearGradient(0,0,0,pattern.height*.16);
      ceilingLight.addColorStop(0,'rgba(255,244,227,.28)');
      ceilingLight.addColorStop(.24,'rgba(255,244,227,.11)');
      ceilingLight.addColorStop(1,'rgba(255,244,227,0)');
      ctx.fillStyle = ceilingLight;
      ctx.fillRect(0,0,pattern.width,pattern.height*.16);
    }
    const texture = new THREE.CanvasTexture(pattern);
    texture.colorSpace = THREE.SRGBColorSpace;
    return {map:texture, bumpMap:relief ? new THREE.CanvasTexture(relief) : null};
  }

  return {
    capture() {
      if (!canvas.width || !canvas.height) throw new Error('3D view is not ready');
      const image = document.createElement('canvas');
      const scale = Math.min(1,1400/Math.max(canvas.width,canvas.height));
      image.width = Math.max(1,Math.round(canvas.width*scale));
      image.height = Math.max(1,Math.round(canvas.height*scale));
      const context = image.getContext('2d');
      context.fillStyle = getComputedStyle(canvas).backgroundColor;
      context.fillRect(0,0,image.width,image.height);
      placeholders.visible = false;
      try {
        draw();
        context.drawImage(canvas,0,0,image.width,image.height);
      } finally {
        placeholders.visible = true;
        draw();
      }
      return image;
    },
    async setWallFinish(choice) {
      wallFinish = choice;
      if (!builder || disposed) return;
      const preset = tilePresets[choice];
      if (preset && !tileTextures.has(choice)) {
        const loader = new THREE.ImageLoader();
        const pending = Promise.all(preset.faces.map(face =>
          loader.loadAsync(new URL('./shower-' + choice + '-' + face + '.jpg',import.meta.url).href)
        )).then(images => disposed ? [] : [
          wallTexture(images,wallWidth,0,preset),
          wallTexture(images,partitionDepth,3,preset),
          wallTexture(images,partitionDepth,1,preset),
        ]).catch(error => { tileTextures.delete(choice); throw error; });
        tileTextures.set(choice,pending);
      }
      const textures = preset ? await tileTextures.get(choice) : [];
      if (disposed || wallFinish !== choice) return;
      tileWalls.forEach((material,index) => {
        material.map = textures[index]?.map ?? null;
        material.bumpMap = textures[index]?.bumpMap ?? null;
        material.bumpScale = preset?.glazed ? mm(1.5) : 1;
        material.roughness = preset?.polished ? .40 : preset?.glazed ? .47 : wall.roughness;
        material.envMapIntensity = preset?.polished ? .36 : preset?.glazed ? .26 : wall.envMapIntensity;
        material.clearcoat = preset?.polished ? .46 : 0;
        material.clearcoatRoughness = .29;
        material.color.setHex(preset?.tint ?? 0xd9d0c4);
        material.needsUpdate = true;
      });
      draw();
    },
    update({sku,mixerModel,upperModel,upperSku,handModel,handMount,spoutModel,finishCode,bundledHand,bundledSpout}) {
      visibleUpper = upperModels.get(upperModel ?? upperSku?.replace(/-[A-Z]+$/i,'')) ?? null;
      if (builder) {
        ceilingSelected = Boolean(visibleUpper &&
          (recessedPanels[visibleUpper.name] || visibleUpper.name.startsWith('629-')));
        ceilingViewButton.hidden = !visibleUpper;
        if (!visibleUpper) setCeilingView(false);
        else updateShowerViewLabel();
        placeholderParts.upper.visible = !visibleUpper;
        placeholderParts.hand.visible = !(handModel || bundledHand);
        placeholderParts.spout.visible = !(spoutModel || bundledSpout);
        placeholderParts.mixer.visible = !mixerModel;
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
      finish.setValues(finishMaterials[code] ?? polishedMetal);
      showerNozzles.color.setHex(['B','GM','SGM'].includes(code) ? 0x77736f : 0x494541);
      draw();
    },
    dispose() {
      disposed = true;
      for (const pending of tileTextures.values()) {
        pending.then(textures => textures.forEach(({map,bumpMap}) => {
          map.dispose();
          bumpMap?.dispose();
        }),() => {});
      }
      tileTextures.clear();
      observer.disconnect();
      geometries.forEach(geometry => geometry.dispose());
      unoMarkings.forEach(({texture,material}) => {
        texture.dispose();
        material.dispose();
      });
      for (const material of [finish,dark,showerNozzles,cellLattice,wall,...tileWalls]) material.dispose();
      ceilingMaterial?.dispose();
      placeholderMaterial?.dispose();
      environment.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
