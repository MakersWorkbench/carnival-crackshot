import assert from "node:assert/strict";
import test from "node:test";
import { punchPoints, paperTickets, looseCells } from "../paper-score.mjs";

test("clean red hits pay full, hits that also tear white pay half",()=>{
    assert.equal(punchPoints(100,0,1000),100);
    assert.equal(punchPoints(100,20,1000),50);
    assert.equal(punchPoints(0,50,1000),0);
    assert.equal(punchPoints(1000,0,1000),1000);
});

test("99% wins the most tickets, 88% pays some, and 10 spare BBs at 99% add a bonus",()=>{
    assert.equal(paperTickets(.995,3),10);
    assert.equal(paperTickets(.99,10),10);
    assert.equal(paperTickets(.95,20),4);
    assert.equal(paperTickets(.88,0),4);
    assert.equal(paperTickets(.87,30),2);
    assert.equal(paperTickets(.74,30),0);
});

test("paper cut off from the clipped top edge comes loose",()=>{
    // 5x5 sheet with a ring of holes around the centre cell.
    const w=5, paper=new Uint8Array(25).fill(1), loose=new Uint8Array(25);
    for(const i of [6,7,8,11,13,16,17,18]) paper[i]=0;
    assert.equal(looseCells(paper,w,5,loose),1);
    assert.equal(loose[12],1);
    // Open the ring and the centre stays hanging.
    paper[7]=1;
    assert.equal(looseCells(paper,w,5,loose),0);
    // A cut straight across drops everything below it.
    const strip=new Uint8Array(25).fill(1);
    for(let c=0;c<5;c++) strip[10+c]=0;
    assert.equal(looseCells(strip,w,5,loose),10);
});
