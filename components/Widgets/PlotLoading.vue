<template>
	<div
		class="plot-loading"
		role="status"
		aria-live="polite"
		aria-label="Loading visualization"
	>
		<img :src="logo" alt="" width="170" height="103" />
	</div>
</template>

<script>
import logo from '~/static/201805.OpenEBench.logo.Animated.0050secs.gif';

export default {
	data() {
		return { logo };
	},
};
</script>

<style scoped>
.plot-loading {
	min-height: 260px;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	color: #555;
}
</style>
