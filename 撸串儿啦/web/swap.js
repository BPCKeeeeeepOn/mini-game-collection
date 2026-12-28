'use strict';
// Same level as the refill example, with the beef and peppers left on their plates.
const refill=require('./refill');
module.exports={
  stage:6,
  moves:refill.moves.concat(19,23,27,5,6,24,28,26),
  focus:29,
  cue:'点最后一块鸡翅，看看右边换什么串'
};
