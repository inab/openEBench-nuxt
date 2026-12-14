<template>
	<v-container>
		<v-skeleton-loader
			v-if="$store.state.challenge.loading.challenge"
			class="mb-5"
			type="heading, list-item-three-line"
		/>
		<div v-else-if="$store.state.challenge.error"></div>
		<div v-else class="mx-3">
			<h1 class="text-h4">
				{{ challenge.challenge_label }} ({{ challenge._id }})
			</h1>
			<h2 class="text-subtitle-1 font-italic mb-5">
				{{ challenge.name }}
			</h2>

			<!-- Description -->
			<div v-if="!$store.state.challenge.loading.datasets">
				<div v-for="(plot, index) in plots" :key="plot.key">
					<div v-if="index == tab">
						<div
							v-if="
								plot.data.datalink &&
								plot.data.datalink.inline_data &&
								plot.data.datalink.inline_data.visualization
							"
						>
							<ChartDescriptionCard
								:data="plot.data"
								:challenge_label="challenge.challenge_label"
								:representation="plot.representation"
							></ChartDescriptionCard>
						</div>
					</div>
				</div>
			</div>
		</div>
		<PlotLoading v-if="$store.state.challenge.loading.datasets" />
		<div v-else-if="$store.state.challenge.error" class="block-error">
			<ApiError />
		</div>
		<!-- Check if datasets exist and have items -->
		<div v-else-if="plots.length > 0">
			<h2 class="text-h6 mt-8 mx-3">
				Choose the metrics you want to visualize in the diagram:
			</h2>
			<v-chip-group
				v-model="tab"
				active-class="accent--text"
				column
				mandatory
				class="mx-3"
			>
				<v-chip
					v-for="plot in plots"
					:key="plot.key"
					class="plot-chip"
					:title="plot.fullLabel"
				>
					{{ plot.label }}
				</v-chip>
			</v-chip-group>
			<v-tabs-items v-model="tab" class="mx-4">
				<v-tab-item
					v-for="(plot, index) in plots"
					:key="plot.key"
					:transition="false"
				>
					<div v-if="index == tab">
						<div>
							<LoaderChartWidgets
								:data="plot.data"
								:metrics="metrics"
								:representation="plot.representation"
							></LoaderChartWidgets>
						</div>
					</div>
				</v-tab-item>
			</v-tabs-items>
		</div>
		<!-- Empty state when no datasets -->
		<div v-else class="text--secondary mt-6 mx-10" align="center">
			<v-img :src="illustration" contain max-height="300" />
			<h2 class="text-h5 mt-4">No visualization available</h2>
			<p class="text-body-1">
				There are no datasets or metrics available for this challenge yet.
			</p>
		</div>
	</v-container>
</template>

<script>
import { mapGetters } from 'vuex';
import LoaderChartWidgets from '~/components/Widgets/LoaderChartWidgets';
import PlotLoading from '~/components/Widgets/PlotLoading';
import ChartDescriptionCard from '~/components/Cards/ChartDescriptionCard';
import ApiError from '~/components/Molecules/ApiError';

export default {
	name: 'CommunityChallengePlotsPage',
	components: {
		LoaderChartWidgets,
		PlotLoading,
		ChartDescriptionCard,
		ApiError,
	},
	data() {
		return {
			hostName: this.$config.OEB_LEGACY_ANGULAR_URI,
			tab: 0,
			m: [],
			illustration: require('~/static/images/illustrations/empty-state.svg'),
		};
	},
	computed: {
		...mapGetters('challenge', {
			datasets: 'datasetsList',
			challenge: 'challenge',
			metrics: 'metrics',
		}),
		...mapGetters('community', {
			currentEvent: 'currentEvent',
			community: 'community',
		}),
		plots() {
			const plots = (this.datasets || []).flatMap((data, datasetIndex) => {
				const visualization = data.datalink?.inline_data?.visualization;
				const representations = visualization?.representations;
				const options =
					Array.isArray(representations) && representations.length
						? representations
						: [null];
				return options.map((representation, index) => {
					const type = representation?.type ?? visualization?.type;
					let label;
					let fullLabel;
					if (representation) {
						const metricSeries = Array.isArray(representation.metrics_series)
							? representation.metrics_series
							: [];
						const metricIds = metricSeries
							.map((metric) => metric?.metric_id || metric?.title)
							.filter(Boolean);
						const participants =
							data.datalink?.inline_data?.challenge_participants;
						const toolNames = [
							...new Set(
								(Array.isArray(participants) ? participants : [])
									.map(
										(participant) => participant?.label || participant?.tool_id
									)
									.filter((name) => typeof name === 'string' && name.trim())
									.map((name) => name.trim())
							),
						];
						const plotNames = {
							'radar-plot':
								typeof representation.type_group_id === 'string' &&
								representation.type_group_id.includes('technical')
									? 'Technical radar plot'
									: 'Radar plot',
							'aggregated-bar-plot': 'Aggregated bar plot',
							'technical-raw-plot': 'Technical metric bar plots',
						};
						const plotName = plotNames[type] || type || 'Visualization';
						const metricLabel = `${metricIds.length} ${
							metricIds.length === 1 ? 'metric' : 'metrics'
						}`;
						const shortNames = toolNames
							.slice(0, 2)
							.map((name) =>
								name.length > 20 ? `${name.slice(0, 17)}...` : name
							);
						const toolLabel =
							toolNames.length > 2
								? `${shortNames.join(' + ')} + ${toolNames.length - 2} more`
								: shortNames.join(' + ');
						label = [plotName, metricLabel, toolLabel]
							.filter(Boolean)
							.join(' | ');
						fullLabel = toolNames.join(' + ') || undefined;
					} else if (type === '2D-plot') {
						label = [visualization.x_axis, visualization.y_axis]
							.filter(Boolean)
							.join(' + ');
					} else if (type === 'box-plot') {
						label = visualization.available_metrics?.[0];
					} else {
						label = visualization?.metric;
					}
					return {
						key: `${data._id || datasetIndex}-${index}`,
						data,
						representation,
						label:
							label || type || data._id || `Visualization ${datasetIndex + 1}`,
						fullLabel,
					};
				});
			});
			const labelCounts = plots.reduce((counts, plot) => {
				counts[plot.label] = (counts[plot.label] || 0) + 1;
				return counts;
			}, {});
			return plots.map((plot) => ({
				...plot,
				label:
					labelCounts[plot.label] > 1
						? `${plot.label} (${plot.data._id || plot.key})`
						: plot.label,
			}));
		},
		breadcrumbs() {
			// Check if user came from projects page
			const fromProjects = this.$route.query.from === 'projects';
			const projectId = this.$route.params.community; // This is OEBC015
			const challenge =
				this.challenge?._id === this.$route.params.id ? this.challenge : null;
			const challengeName =
				challenge?.name || challenge?.challenge_label || 'Challenge';
			const community =
				this.community?._id === projectId ? this.community : null;

			if (fromProjects) {
				// Breadcrumbs when coming from projects
				return [
					{
						text: 'Home',
						disabled: false,
						exact: true,
						to: '/',
					},
					{
						text: 'Project Spaces',
						disabled: false,
						exact: true,
						to: '/projects',
					},
					{
						text: community?.acronym || community?.name || projectId,
						disabled: false,
						exact: true,
						to: `/projects/${projectId}`,
					},
					{
						text: challengeName,
						disabled: true,
					},
				];
			} else {
				// Original breadcrumbs when coming from benchmarking
				return [
					{
						text: 'Home',
						disabled: false,
						exact: true,
						to: '/',
					},
					{
						text: 'Benchmarking Communities',
						disabled: false,
						exact: true,
						to: '/benchmarking',
					},
					{
						text:
							(community?.acronym || this.$route.params.community) + ' Events',
						disabled: false,
						exact: true,
						to: './events',
					},
					{
						text:
							community && this.currentEvent
								? this.currentEvent.name
								: this.$route.params.community + ' Results',
						disabled: false,
						exact: true,
						to: './?event=' + this.$route.params.id,
					},
					{
						text: challengeName,
						disabled: true,
						to: this.$route.params.id,
					},
				];
			}
		},
	},
	watch: {
		breadcrumbs() {
			this.$parent.$emit('emitBreadcrumbs', this.breadcrumbs);
		},
	},
	mounted() {
		this.$parent.$emit('emitBreadcrumbs', this.breadcrumbs);
		if (this.community?._id !== this.$route.params.community) {
			this.$store.dispatch('community/getCommunity', {
				id: this.$route.params.community,
			});
		}
		if (this.$store.state.challenge.challenge._id !== this.$route.params.id) {
			this.$store.dispatch('challenge/getChallenge', {
				id: this.$route.params.id,
			});
		}
	},
};
</script>

<style scoped>
.container {
	max-width: 1300px !important;
}

.plot-chip {
	max-width: 100%;
	height: auto;
	min-height: 32px;
	padding-top: 4px;
	padding-bottom: 4px;
}

.plot-chip ::v-deep .v-chip__content {
	white-space: normal;
	overflow-wrap: anywhere;
}

.block-error {
	height: calc(100% - 390px);
	min-height: 500px;
	display: flex;
	justify-content: center;
	align-items: center;
}
</style>
