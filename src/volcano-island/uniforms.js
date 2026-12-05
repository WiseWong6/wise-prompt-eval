// 全局 uniform：时间、昼夜、火山活动、风等，各模块共享。
import { uniform } from 'three/tsl';
import { Color, Vector2 } from 'three/webgpu';

export const U = {
  time: uniform(0),                              // 模拟时间（秒）
  day: uniform(1),                               // 白天 0..1
  night: uniform(0),                             // 夜晚 0..1
  ambient: uniform(new Color(1, 1, 1)),          // 不发光表面的光照色调
  bgTop: uniform(new Color(0.105, 0.113, 0.133)),
  bgBottom: uniform(new Color(0.0125, 0.013, 0.0175)),
  fogColor: uniform(new Color(0.0125, 0.013, 0.0175)),
  pressure: uniform(0),                          // 蓄压 0..1
  activity: uniform(0),                          // 火山活动 0..1（岩浆室、岩浆通道）
  eruption: uniform(0),                          // 喷发余辉 0..1
  glow: uniform(1),                              // 剖面发光开关
  wind: uniform(0),                              // 风力 0..1
  windDir: uniform(new Vector2(1, 0.35)),        // 风向（xz）
  volcano: uniform(new Vector2(-0.35, -0.3)),    // 火山口位置
};
