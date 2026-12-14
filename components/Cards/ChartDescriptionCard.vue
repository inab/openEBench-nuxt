<template>
	<div v-if="plotType">
		<!-- Scatter -->
		<div v-if="plotType === '2D-plot'">
			<p>
				In this Scatter plot two metrics from the challenge
				<strong> {{ challenge_label }} </strong> are represented in the X and Y
				axis, showing the results from the participating tools in this
				challenge.
			</p>
			<ul>
				<p>
					The grey and orange lines represent the Pareto frontier, which runs
					through the tools of the participants, showing the best efficiency,
					the grey line corresponds to the 'Global pareto' which remains fixed
					in the graph and the orange line to the 'Dynamic pareto', which is
					updated according to the visible tools.
				</p>

				<p>The arrow on the graph represents the optimal corner.</p>

				<p>
					The menu button above the diagram can be used to switch between the
					different classification methods / visualization modes (Square
					Quartiles; Diagonal Quartiles, and k-means Clustering).
				</p>
			</ul>

			<v-alert class="mt-8" border="left" dense text color="info" type="info">
				These classifications will only be available when there are four or more
				participants tools and the dataset has an optimal display.
			</v-alert>
		</div>

		<!-- Barplot -->
		<div v-else-if="plotType === 'bar-plot'">
			<p>
				In this Bar plot one metric from the challenge
				<strong> {{ challenge_label }} </strong> is represented in Y axis,
				showing the results from the participating tools in this challenge.
			</p>
			<ul>
				<p>
					If the participants are similar there is an optimal view button to
					check all the details between them.
				</p>
				<p>
					The menu button above the diagram can be used to show the
					classification in quartiles.
				</p>
			</ul>
			<v-alert class="mt-8" border="left" dense text color="info" type="info">
				The default order is given the maximum value in the first quartile. The
				classification in quartiles only can be available with a minimum of four
				participants.
			</v-alert>
		</div>

		<!-- Box Plot -->
		<div v-else-if="plotType === 'box-plot'">
			<p>
				In this Box Plot the results of a benchmarking challenge,
				<strong> {{ challenge_label }} </strong> display the representation of
				the distribution of a dataset on a seven-number summary of data-points:
			</p>
			<ul>
				<p>
					The “minimum” and “lowerfence”, quartile (Q1), median, third quartile
					(Q3), “maximum” and “upperfence” values.
				</p>
				<p>
					The metric of the challenges (available_metrics) is represented in Y
					axis by default. If the participants have an optimization default
					view, the graph should print with it .
				</p>
			</ul>
			<v-alert class="mt-8" border="left" dense text color="info" type="info">
				The menu button above the diagram can be used to switch the default
				visualization ordered by median value of each participant.
			</v-alert>
		</div>
		<div v-else-if="plotType === 'radar-plot'">
			<p>
				This radar plot compares participant results across the metrics in the
				<strong>{{ challenge_label }}</strong> challenge. Each axis represents a
				metric. Use the legend to show or hide participants, and hover over a
				metric to inspect its values.
			</p>
		</div>
		<div v-else-if="plotType === 'aggregated-bar-plot'">
			<p>
				This plot compares participants across the metrics in the
				<strong>{{ challenge_label }}</strong> challenge. Bars are normalized
				separately for each metric; compare participants within a metric rather
				than bar heights across different metrics.
			</p>
		</div>
		<div v-else-if="plotType === 'technical-raw-plot'">
			<p>
				These plots compare participant measurements for each metric in the
				<strong>{{ challenge_label }}</strong> challenge. Each chart uses the
				metric's original units and its own axis.
			</p>
		</div>
	</div>
</template>
<script>
export default {
	name: 'ChartDescriptionCard',
	props: {
		data: {
			type: Object,
			required: true,
		},
		challenge_label: {
			type: String,
			required: true,
		},
		representation: {
			type: Object,
			default: null,
		},
	},
	computed: {
		plotType() {
			return (
				this.representation?.type ??
				this.data.datalink?.inline_data?.visualization?.type
			);
		},
	},
};
</script>

<style scoped>
li {
	line-height: 22px !important;
	size: 14px !important;
}
</style>
