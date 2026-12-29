// Draws the board with WebGL 2: one panel and 2,400 instanced discs that turn over in 3D.
import { COUNT } from "./frame.ts";

export type Layout = { cols: number; rows: number };
export type Pose = {
  /** Board centre and cell size in CSS pixels of the canvas. */
  x: number;
  y: number;
  cell: number;
  from: Layout;
  to: Layout;
  /** 0 = `from` layout, 1 = `to` layout. */
  morph: number;
  tiltX: number;
  tiltY: number;
  /** Light position over the board, -1..1 on both axes. */
  lightX: number;
  lightY: number;
};
export type Colors = { panel: string; off: string; on: string; alert: string; paper: string };

const COMMON = `#version 300 es
precision highp float;
uniform vec2 uView; uniform vec3 uPlace; uniform vec4 uGrid; uniform float uMorph; uniform vec2 uTilt;
vec3 turn(vec3 p){
  float a=uTilt.x,b=uTilt.y;
  p=vec3(p.x,p.y*cos(a)-p.z*sin(a),p.y*sin(a)+p.z*cos(a));
  return vec3(p.x*cos(b)+p.z*sin(b),p.y,-p.x*sin(b)+p.z*cos(b));
}
vec4 project(vec3 p){
  float d=max(uView.x,uView.y)*1.6; float w=(d-p.z)/d;
  vec2 s=(uPlace.xy+p.xy/w)/uView*2.0-1.0;
  return vec4(s.x*w,-s.y*w,0.0,w);
}`;

const PANEL_VS = `${COMMON}
in vec2 aCorner; uniform float uShadow; out vec2 vP; out vec2 vHalf; out vec2 vGrid;
void main(){
  vec2 grid=mix(uGrid.xy,uGrid.zw,uMorph);
  vHalf=(grid*.5+.7)*uPlace.z;
  vec2 half_=vHalf+uShadow*uPlace.z*5.0;
  vP=aCorner*half_; vGrid=vP/uPlace.z+grid*.5;
  gl_Position=project(turn(vec3(vP+vec2(0.0,uShadow*uPlace.z*1.6),-uShadow*uPlace.z*2.0)));
}`;
const PANEL_FS = `${COMMON}
in vec2 vP; in vec2 vHalf; in vec2 vGrid; uniform float uShadow; uniform vec3 uPanel; uniform vec2 uLight; out vec4 o;
void main(){
  float r=uPlace.z*1.1; vec2 q=abs(vP)-vHalf+r;
  float d=length(max(q,0.0))+min(max(q.x,q.y),0.0)-r;
  if(uShadow>0.0){ float a=smoothstep(uPlace.z*4.0,-uPlace.z*3.0,d)*.34; o=vec4(uPanel*.4*a,a); return; }
  float a=clamp(.5-d/max(fwidth(d),.001),0.0,1.0);
  float hole=length(fract(vGrid)-.5);
  float still=1.0-smoothstep(0.0,.04,uMorph)*smoothstep(1.0,.96,uMorph);
  float inside=step(d,-uPlace.z*.65);
  vec3 c=uPanel*(1.0-.35*still*inside*smoothstep(.5,.44,hole));
  c+=.05*smoothstep(1.4,0.0,length(vP/vHalf-uLight));
  c+=.10*smoothstep(uPlace.z*.16,0.0,abs(d+uPlace.z*.12));
  o=vec4(c*a,a);
}`;
const DISC_VS = `${COMMON}
in vec2 aCorner; in vec4 aState; uniform vec3 uFaces[4]; uniform vec2 uLight;
out vec2 vUv; out vec3 vColor; out float vShade; out float vGlint;
vec2 cell(vec2 grid,float i){ return vec2(mod(i,grid.x),floor(i/grid.x))+.5-grid*.5; }
void main(){
  float i=float(gl_InstanceID);
  vec2 at=mix(cell(uGrid.xy,i),cell(uGrid.zw,i),uMorph);
  float angle=aState.x*3.14159265; float c=cos(angle),s=sin(angle);
  float skew=.7854; vec2 axis=vec2(cos(skew),sin(skew)); vec2 across=vec2(-axis.y,axis.x);
  vec2 q=aCorner*.45; float u=dot(q,axis),v=dot(q,across);
  vec3 local=vec3(axis*u+across*v*c,v*s);
  float fly=sin(uMorph*3.14159265)*(2.0+mod(i*7.13,9.0));
  vec3 p=vec3(at+local.xy,local.z+aState.w+fly+.12)*uPlace.z;
  vec3 n=turn(vec3(-across*s,c)); if(n.z<0.0)n=-n;
  vec3 l=normalize(vec3(uLight.x*.9-at.x/30.0,uLight.y*.9-at.y/30.0,1.15));
  vShade=.66+.4*max(dot(n,l),0.0);
  vGlint=pow(max(dot(n,normalize(l+vec3(0,0,1))),0.0),26.0);
  vUv=aCorner; vColor=uFaces[int(aState.x<.5?aState.y:aState.z)];
  gl_Position=project(turn(p));
}`;
const DISC_FS = `#version 300 es
precision highp float;
in vec2 vUv; in vec3 vColor; in float vShade; in float vGlint; out vec4 o;
void main(){
  float d=length(vUv); float e=max(fwidth(d),.001);
  float a=clamp((1.0-d)/e,0.0,1.0); if(a<=0.0)discard;
  float rim=smoothstep(.72,.98,d);
  vec3 c=vColor*vShade*(1.0-.22*rim)+vec3(.09)*vGlint*(1.0-rim);
  o=vec4(c*a,a);
}`;

function rgb(hex: string) {
  const v = Number.parseInt(hex.trim().slice(1), 16);
  return [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255] as const;
}

export class Renderer {
  /** Per disc: turn 0..1, face before, face after, lift in cells. */
  readonly state = new Float32Array(COUNT * 4);
  private gl: WebGL2RenderingContext;
  private canvas: HTMLCanvasElement;
  private panel: WebGLProgram;
  private disc: WebGLProgram;
  private buffer: WebGLBuffer;
  private panelArray: WebGLVertexArrayObject;
  private discArray: WebGLVertexArrayObject;
  private uniforms = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();

  /** Returns null when the browser has no WebGL 2 or a shader does not compile; the page keeps its still pictures then. */
  static create(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: "low-power" });
    if (!gl) return null;
    try {
      return new Renderer(canvas, gl);
    } catch (error) {
      console.warn("보드를 WebGL로 그리지 못했습니다", error);
      return null;
    }
  }

  private constructor(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext) {
    this.canvas = canvas;
    this.gl = gl;
    this.panel = this.program(PANEL_VS, PANEL_FS);
    this.disc = this.program(DISC_VS, DISC_FS);
    const corners = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.state.byteLength, gl.DYNAMIC_DRAW);
    const array = (program: WebGLProgram, instanced: boolean) => {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, corners);
      const corner = gl.getAttribLocation(program, "aCorner");
      gl.enableVertexAttribArray(corner);
      gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
      if (instanced) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
        const state = gl.getAttribLocation(program, "aState");
        gl.enableVertexAttribArray(state);
        gl.vertexAttribPointer(state, 4, gl.FLOAT, false, 0, 0);
        gl.vertexAttribDivisor(state, 1);
      }
      return vao;
    };
    this.panelArray = array(this.panel, false);
    this.discArray = array(this.disc, true);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
  }

  private program(vertex: string, fragment: string) {
    const { gl } = this;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const logs = gl.getAttachedShaders(program)?.map((s) => gl.getShaderInfoLog(s)).join("\n");
      throw new Error(`${gl.getProgramInfoLog(program)}\n${logs}`);
    }
    this.uniforms.set(program, new Map());
    return program;
  }

  private at(program: WebGLProgram, name: string) {
    const known = this.uniforms.get(program)!;
    if (!known.has(name)) known.set(name, this.gl.getUniformLocation(program, name));
    return known.get(name)!;
  }

  setColors(colors: Colors) {
    const { gl } = this;
    gl.useProgram(this.panel);
    gl.uniform3fv(this.at(this.panel, "uPanel"), rgb(colors.panel));
    gl.useProgram(this.disc);
    gl.uniform3fv(this.at(this.disc, "uFaces"), [colors.off, colors.on, colors.alert, colors.paper].flatMap((c) => [...rgb(c)]));
  }

  resize(width: number, height: number, ratio: number) {
    const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)];
    if (this.canvas.width !== w || this.canvas.height !== h) [this.canvas.width, this.canvas.height] = [w, h];
    this.gl.viewport(0, 0, w, h);
  }

  clear() {
    this.gl.clear(this.gl.COLOR_BUFFER_BIT);
  }

  draw(pose: Pose, width: number, height: number) {
    const { gl } = this;
    this.clear();
    for (const program of [this.panel, this.disc]) {
      gl.useProgram(program);
      gl.uniform2f(this.at(program, "uView"), width, height);
      gl.uniform3f(this.at(program, "uPlace"), pose.x, pose.y, pose.cell);
      gl.uniform4f(this.at(program, "uGrid"), pose.from.cols, pose.from.rows, pose.to.cols, pose.to.rows);
      gl.uniform1f(this.at(program, "uMorph"), pose.morph);
      gl.uniform2f(this.at(program, "uTilt"), pose.tiltX, pose.tiltY);
      gl.uniform2f(this.at(program, "uLight"), pose.lightX, pose.lightY);
    }
    gl.useProgram(this.panel);
    gl.bindVertexArray(this.panelArray);
    for (const shadow of [1, 0]) {
      gl.uniform1f(this.at(this.panel, "uShadow"), shadow);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.useProgram(this.disc);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.state);
    gl.bindVertexArray(this.discArray);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, COUNT);
  }
}
