'use strict';
const order=['cat','sea','jelly','lamp','sky'];
const data=[
 ['滑动解谜','挪出一条路，送小橘出门','#ffb54c'],
 ['反弹连击','借墙反弹，一炮清掉鱼群','#4cdeff'],
 ['物理合成','同款碰一碰，调出新口味','#ff87aa'],
 ['旋转灯路','接通萤火，点亮整条长街','#ffcf62'],
 ['飞行挑战','穿过云隙，带着信件着陆','#67e2d5']
];
module.exports=order.map((id,i)=>({id,title:require('../src/games/'+id).meta.title,genre:data[i][0],desc:data[i][1],color:data[i][2]}));
