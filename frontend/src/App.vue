<template>
  <el-config-provider :locale="locale">
    <div id="app">
      <router-view />
    </div>
  </el-config-provider>
</template>

<script setup>
import { ref } from 'vue'
import en from 'element-plus/dist/locale/en.mjs'

const locale = ref(en)
</script>

<style>
#app {
  min-height: 100vh;
  background-color: #f5f7fa;
}

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}
</style>