'use strict';
const { connect } = require('./runtime.js');
const config = require('./config.js');
const canvas = wx.createCanvas();
connect(wx, canvas, { config });
